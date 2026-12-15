"use server";

import { cache } from "react";
import { revalidatePath } from "next/cache";
import { createClient, getAuthenticatedUser } from "@/lib/supabase/server";
import { Event, EventStatus, Client, Database, FinancialStatus } from "@/types/database";
import { syncEventToGoogleCalendar, deleteGoogleCalendarEvent } from "@/lib/google/calendar";
import { parseEventDateToIso } from "@/lib/utils";
import { addMonthsToIsoDate } from "@/lib/finance/calculations";

export type EventUpdate = Database["public"]["Tables"]["events"]["Update"];

export interface EventInput {
  clientId: string;
  title: string;
  date: string;
  location?: string | null;
  status?: EventStatus;
  price?: number;
  notes?: string | null;
  syncToFinance?: boolean;
  financeInstallments?: 1 | 2;
  financeStatus?: FinancialStatus;
}

export type EventWithClientInfo = Event & {
  client: Client;
};

export async function getEvents(statusFilter?: EventStatus): Promise<EventWithClientInfo[]> {
  const user = await getAuthenticatedUser();

  if (!user) {
    throw new Error("Não autenticado.");
  }

  const supabase = await createClient();

  let query = supabase
    .from("events")
    .select("*, client:clients(*)")
    .eq("user_id", user.id)
    .order("date", { ascending: true });

  if (statusFilter) {
    query = query.eq("status", statusFilter);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(error.message);
  }

  return (data || []) as unknown as EventWithClientInfo[];
}

export const getEventById = cache(async (id: string): Promise<EventWithClientInfo | null> => {
  const user = await getAuthenticatedUser();

  if (!user) {
    throw new Error("Não autenticado.");
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("events")
    .select("*, client:clients(*)")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (error || !data) {
    return null;
  }

  return data as unknown as EventWithClientInfo;
});

export async function createEventAction(input: EventInput) {
  const user = await getAuthenticatedUser();

  if (!user) {
    return { error: "Não autenticado." };
  }

  if (!input.title.trim()) {
    return { error: "O título da captação é obrigatório." };
  }

  if (!input.clientId) {
    return { error: "Selecione um cliente para o evento." };
  }

  if (!input.date) {
    return { error: "A data e horário são obrigatórios." };
  }

  const supabase = await createClient();

  // Validação BOLA/IDOR: Garantir que o cliente informado pertence ao usuário autenticado
  const { data: clientOwnerCheck, error: clientOwnerError } = await supabase
    .from("clients")
    .select("id")
    .eq("id", input.clientId)
    .eq("user_id", user.id)
    .single();

  if (clientOwnerError || !clientOwnerCheck) {
    return { error: "Cliente selecionado não encontrado ou inválido." };
  }

  const parsedPrice = input.price !== undefined ? Number(input.price) : 0;
  if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
    return { error: "Informe um valor válido maior ou igual a zero." };
  }

  const { data, error } = await supabase
    .from("events")
    .insert({
      user_id: user.id,
      client_id: input.clientId,
      title: input.title.trim(),
      date: parseEventDateToIso(input.date),
      location: input.location?.trim() || null,
      status: input.status || "budget_lead",
      price: parsedPrice,
      notes: input.notes?.trim() || null,
    })
    .select("*, client:clients(*)")
    .single();

  if (error) {
    return { error: error.message };
  }

  // Automação: Sincroniza com Google Calendar se conectado
  let syncedEventData = data as unknown as EventWithClientInfo;
  try {
    const { data: profile } = await supabase
      .from("profiles")
      .select("google_refresh_token, google_access_token")
      .eq("id", user.id)
      .maybeSingle();

    if (profile?.google_refresh_token || profile?.google_access_token) {
      const syncRes = await syncEventToGoogleCalendar(user.id, syncedEventData);
      if (syncRes?.googleEventId) {
        syncedEventData = {
          ...syncedEventData,
          google_event_id: syncRes.googleEventId,
        };
      }
    }
  } catch (syncErr) {
    console.error("Aviso: Sincronização inicial com Google Calendar não concluída:", syncErr);
    // Não bloqueia a criação do evento no banco
  }

  // Automação não-bloqueante: Lança receita vinculada no Módulo Financeiro se habilitado
  if (input.syncToFinance && Number(syncedEventData.price) > 0) {
    try {
      await insertEventFinanceTransactions(supabase, user.id, syncedEventData, {
        installments: input.financeInstallments,
        financeStatus: input.financeStatus,
      });
    } catch (finErr) {
      console.error("Aviso: Lançamento financeiro automático não concluído:", finErr);
    }
  }

  revalidatePath("/events");
  revalidatePath("/dashboard");
  revalidatePath("/tasks");
  revalidatePath("/financeiro");
  revalidatePath(`/clients/${input.clientId}`);
  return { data: syncedEventData };
}

function formatEventDateForFinance(isoDate: string): string {
  try {
    const d = new Date(isoDate);
    if (!isNaN(d.getTime())) {
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Sao_Paulo",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(d);
    }
  } catch {
    // Fallback below
  }
  return isoDate.slice(0, 10);
}

async function insertEventFinanceTransactions(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  eventData: EventWithClientInfo,
  options: { installments?: 1 | 2; financeStatus?: FinancialStatus }
) {
  const baseDate = formatEventDateForFinance(eventData.date);
  const totalPrice = Math.round(Number(eventData.price) * 100) / 100;
  const defaultStatus: FinancialStatus =
    options.financeStatus === "Recebido" || eventData.status === "finished"
      ? "Recebido"
      : "Pendente";

  if (options.installments === 2) {
    const firstHalf = Math.round((totalPrice / 2) * 100) / 100;
    const secondHalf = Math.round((totalPrice - firstHalf) * 100) / 100;
    await supabase.from("financial_transactions").insert([
      {
        user_id: userId,
        event_id: eventData.id,
        date: baseDate,
        description: `${eventData.title} 1/2`,
        type: "entrada",
        category: "Receita",
        amount: firstHalf,
        status: defaultStatus,
      },
      {
        user_id: userId,
        event_id: eventData.id,
        date: addMonthsToIsoDate(baseDate, 1),
        description: `${eventData.title} 2/2`,
        type: "entrada",
        category: "Receita",
        amount: secondHalf,
        status: "Pendente",
      },
    ]);
    return;
  }

  await supabase.from("financial_transactions").insert({
    user_id: userId,
    event_id: eventData.id,
    date: baseDate,
    description: eventData.title,
    type: "entrada",
    category: "Receita",
    amount: totalPrice,
    status: defaultStatus,
  });
}

export async function updateEventAction(id: string, input: Partial<EventInput>) {
  const user = await getAuthenticatedUser();

  if (!user) {
    return { error: "Não autenticado." };
  }

  const supabase = await createClient();
  const updatePayload: EventUpdate = {};

  if (input.clientId !== undefined) {
    const { data: clientOwnerCheck, error: clientOwnerError } = await supabase
      .from("clients")
      .select("id")
      .eq("id", input.clientId)
      .eq("user_id", user.id)
      .single();

    if (clientOwnerError || !clientOwnerCheck) {
      return { error: "Cliente selecionado não encontrado ou inválido." };
    }
    updatePayload.client_id = input.clientId;
  }

  if (input.title !== undefined) updatePayload.title = input.title.trim();
  if (input.date !== undefined) updatePayload.date = parseEventDateToIso(input.date);
  if (input.location !== undefined) updatePayload.location = input.location?.trim() || null;
  if (input.status !== undefined) updatePayload.status = input.status;
  if (input.price !== undefined) {
    const parsedPrice = Number(input.price);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      return { error: "Informe um valor válido maior ou igual a zero." };
    }
    updatePayload.price = parsedPrice;
  }
  if (input.notes !== undefined) updatePayload.notes = input.notes?.trim() || null;

  const { data, error } = await supabase
    .from("events")
    .update(updatePayload)
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*, client:clients(*)")
    .single();

  if (error) {
    return { error: error.message };
  }

  // Atualiza no Google Calendar se o usuário estiver conectado
  let updatedEventInfo = data as unknown as EventWithClientInfo;
  try {
    const { data: profile } = await supabase
      .from("profiles")
      .select("google_refresh_token, google_access_token")
      .eq("id", user.id)
      .maybeSingle();

    if (profile?.google_refresh_token || profile?.google_access_token) {
      const syncRes = await syncEventToGoogleCalendar(user.id, updatedEventInfo);
      if (syncRes?.googleEventId) {
        updatedEventInfo = {
          ...updatedEventInfo,
          google_event_id: syncRes.googleEventId,
        };
      }
    }
  } catch (syncErr) {
    console.error("Aviso ao atualizar evento no Google Calendar:", syncErr);
  }

  // Automação não-bloqueante: Sincroniza receita vinculada no Módulo Financeiro se habilitado
  if (input.syncToFinance && Number(updatedEventInfo.price) > 0) {
    try {
      const { data: existingTx } = await supabase
        .from("financial_transactions")
        .select("id, status")
        .eq("event_id", id)
        .eq("user_id", user.id);

      const baseDate = formatEventDateForFinance(updatedEventInfo.date);
      const totalPrice = Math.round(Number(updatedEventInfo.price) * 100) / 100;

      if (!existingTx || existingTx.length === 0) {
        await insertEventFinanceTransactions(supabase, user.id, updatedEventInfo, {
          installments: input.financeInstallments,
          financeStatus: input.financeStatus,
        });
      } else if (existingTx.length === 1) {
        await supabase
          .from("financial_transactions")
          .update({
            description: updatedEventInfo.title,
            amount: totalPrice,
            date: baseDate,
          })
          .eq("id", existingTx[0].id)
          .eq("user_id", user.id);
      }
    } catch (finErr) {
      console.error("Aviso ao sincronizar lançamento financeiro do evento:", finErr);
    }
  }

  revalidatePath("/events");
  revalidatePath("/dashboard");
  revalidatePath("/tasks");
  revalidatePath("/financeiro");
  if (updatedEventInfo.client_id) {
    revalidatePath(`/clients/${updatedEventInfo.client_id}`);
  }
  return { data: updatedEventInfo };
}

export async function updateEventStatusAction(id: string, status: EventStatus) {
  const user = await getAuthenticatedUser();

  if (!user) {
    return { error: "Não autenticado." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("events")
    .update({ status })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*, client:clients(*)")
    .single();

  if (error) {
    return { error: error.message };
  }

  // Ao agendar ou alterar status, sincroniza na agenda se conectado
  if (status === "scheduled" || data.google_event_id) {
    try {
      const { data: profile } = await supabase
        .from("profiles")
        .select("google_refresh_token, google_access_token")
        .eq("id", user.id)
        .maybeSingle();
      if (profile?.google_refresh_token || profile?.google_access_token) {
        const ev = data as unknown as EventWithClientInfo;
        await syncEventToGoogleCalendar(user.id, ev);
      }
    } catch (syncErr) {
      console.error("Aviso ao sincronizar status no Google Calendar:", syncErr);
    }
  }

  // Automação invisível: ao finalizar evento, baixa automaticamente tarefas vinculadas
  if (status === "finished") {
    try {
      await supabase
        .from("tasks")
        .update({ is_done: true, status: "done" })
        .eq("event_id", id)
        .eq("user_id", user.id);
    } catch {}
  }

  revalidatePath("/events");
  revalidatePath("/dashboard");
  revalidatePath("/tasks");
  revalidatePath("/financeiro");
  return { data: data as unknown as EventWithClientInfo };
}

export async function deleteEventAction(id: string) {
  const user = await getAuthenticatedUser();

  if (!user) {
    return { error: "Não autenticado." };
  }

  const supabase = await createClient();

  // Resgata o google_event_id antes da exclusão
  const { data: existingEvent } = await supabase
    .from("events")
    .select("google_event_id")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  const { error } = await supabase
    .from("events")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return { error: error.message };
  }

  // Se o evento possuía vínculo na agenda, remove da conta Google
  if (existingEvent?.google_event_id) {
    deleteGoogleCalendarEvent(user.id, existingEvent.google_event_id).catch(() => {});
  }

  revalidatePath("/events");
  revalidatePath("/dashboard");
  revalidatePath("/tasks");
  revalidatePath("/financeiro");
  return { success: true };
}

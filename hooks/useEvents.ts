import { useEffect, useState } from 'react';
import { ChurchEvent, User } from '../types';
import { supabase } from '../supabaseClient';

interface EventRow {
  id: string;
  title: string;
  event_date: string;
  created_at: string;
}

const mapEventRow = (row: EventRow): ChurchEvent => ({
  id: row.id,
  title: row.title,
  eventDate: row.event_date,
  createdAt: row.created_at,
});

export const useEvents = (currentUser: User | null) => {
  const [events, setEvents] = useState<ChurchEvent[]>([]);

  useEffect(() => {
    const loadEvents = async () => {
      if (!currentUser) {
        setEvents([]);
        return;
      }
      const { data, error } = await supabase
        .from('church_events')
        .select('id, title, event_date, created_at')
        .order('event_date', { ascending: true });
      if (error) {
        console.error('Error loading events', error);
        return;
      }
      setEvents(((data as EventRow[] | null) ?? []).map(mapEventRow));
    };
    void loadEvents();
  }, [currentUser]);

  const addEvent = async (eventData: { title: string; eventDate: string }) => {
    if (!currentUser) throw new Error('Not signed in');
    const { data, error } = await supabase
      .from('church_events')
      .insert({
        title: eventData.title,
        event_date: eventData.eventDate,
        created_by: currentUser.id,
      })
      .select('id, title, event_date, created_at')
      .single();
    if (error || !data) throw error || new Error('Failed to add event');
    setEvents((prev) => [...prev, mapEventRow(data as EventRow)]);
  };

  const updateEvent = async (id: string, eventData: { title: string; eventDate: string }) => {
    const { data, error } = await supabase
      .from('church_events')
      .update({
        title: eventData.title,
        event_date: eventData.eventDate,
      })
      .eq('id', id)
      .select('id, title, event_date, created_at')
      .single();
    if (error || !data) throw error || new Error('Failed to update event');
    const updated = mapEventRow(data as EventRow);
    setEvents((prev) => prev.map((e) => (e.id === id ? updated : e)));
  };

  const deleteEvent = async (id: string) => {
    const { error } = await supabase.from('church_events').delete().eq('id', id);
    if (error) throw error;
    setEvents((prev) => prev.filter((e) => e.id !== id));
  };

  return { events, addEvent, updateEvent, deleteEvent };
};

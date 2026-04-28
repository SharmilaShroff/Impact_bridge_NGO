import { useMemo } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useCollection } from '../../hooks/useFirestore';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import listPlugin from '@fullcalendar/list';
import interactionPlugin from '@fullcalendar/interaction';

const STATUS_COLORS = {
  open: '#818cf8',
  assigned: '#fbbf24',
  in_progress: '#f59e0b',
  completed: '#4ade80',
};

export default function CalendarView() {
  const { user } = useAuth();
  const { data: tasks } = useCollection('tasks', []);

  const myTasks = tasks.filter(t => t.assignedTo === user?.uid || t.status === 'open');

  const events = useMemo(() => myTasks.map(t => ({
    id: t.id,
    title: t.title,
    start: t.scheduledDate?.toDate ? t.scheduledDate.toDate() : t.createdAt?.toDate ? t.createdAt.toDate() : new Date(),
    end: t.completionDate?.toDate ? t.completionDate.toDate() : undefined,
    backgroundColor: STATUS_COLORS[t.status] || '#818cf8',
    borderColor: 'transparent',
    extendedProps: { status: t.status, taskType: t.taskType },
  })), [myTasks]);

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Calendar</h1>
          <p className="page-subtitle">View your tasks scheduled by date</p>
        </div>
      </div>
      <div className="card" style={{ padding: 24 }}>
        <FullCalendar
          plugins={[dayGridPlugin, listPlugin, interactionPlugin]}
          initialView="dayGridMonth"
          headerToolbar={{ left: 'prev,next today', center: 'title', right: 'dayGridMonth,listWeek' }}
          events={events}
          height="auto"
          eventDisplay="block"
          dayMaxEvents={3}
        />
      </div>
      <style>{`
        .fc { --fc-border-color: var(--border-subtle); --fc-page-bg-color: transparent; --fc-neutral-bg-color: var(--bg-tertiary); --fc-today-bg-color: rgba(99,102,241,0.08); color: var(--text-primary); font-family: var(--font-family); }
        .fc .fc-button { background: var(--bg-tertiary); border: 1px solid var(--border-subtle); color: var(--text-primary); font-size: 13px; }
        .fc .fc-button:hover { background: var(--bg-elevated); }
        .fc .fc-button-active { background: var(--primary-600) !important; border-color: var(--primary-500) !important; }
        .fc .fc-col-header-cell { background: var(--bg-secondary); }
        .fc .fc-daygrid-day-number { color: var(--text-secondary); font-size: 13px; }
        .fc .fc-event { border-radius: 6px; padding: 2px 6px; font-size: 12px; }
        .fc-theme-standard td, .fc-theme-standard th { border-color: var(--border-subtle); }
      `}</style>
    </div>
  );
}

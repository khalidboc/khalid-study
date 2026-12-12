"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, ExternalLink } from "lucide-react";
import { createClient } from "@/lib/supabase";

type Notice = {
  id: string;
  title: string;
  body: string | null;
  href: string | null;
  read_at: string | null;
  created_at: string;
};

export function NotificationCenter({ compact = false }: { compact?: boolean }) {
  const [items, setItems] = useState<Notice[]>([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [unreadCount, setUnreadCount] = useState(0);
  const knownIds = useRef<Set<string> | null>(null);
  const unread = unreadCount;

  const load = useCallback(async () => {
    const db = createClient();
    const [{ data, error: loadError }, { count, error: countError }] = await Promise.all([
      db.from("notifications").select("id,title,body,href,read_at,created_at")
        .order("created_at", { ascending: false }).limit(8),
      db.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
    ]);
    if (loadError || countError) {
      setError(loadError?.message ?? countError?.message ?? "Could not load notifications.");
      return;
    }
    setUnreadCount(count ?? 0);
    const nextItems = (data ?? []) as Notice[];
    if (knownIds.current && typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
      for (const item of nextItems) {
        if (!knownIds.current.has(item.id)) {
          new Notification(item.title, { body: item.body ?? "You have a new Khalid Study update.", tag: item.id });
        }
      }
    }
    knownIds.current = new Set(nextItems.map((item) => item.id));
    setItems(nextItems);
  }, []);

  // Active-session reminders: checked on entry and periodically while the app is open.
  const checkReminders = useCallback(async () => {
    const db = createClient();
    const { data: auth } = await db.auth.getUser();
    if (!auth.user) return;

    const now = new Date();
    const soon = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const [tasksResult, examsResult, sessionsResult] = await Promise.all([
      db.from("tasks").select("id,title,due_at,status").not("due_at", "is", null)
        .neq("status", "done").lte("due_at", soon.toISOString()).limit(100),
      db.from("examinations").select("id,starts_at,course_id").gte("starts_at", now.toISOString())
        .lte("starts_at", soon.toISOString()).limit(100),
      db.from("study_sessions").select("id,title,starts_at,completed_at")
        .is("completed_at", null).gte("starts_at", now.toISOString())
        .lte("starts_at", soon.toISOString()).limit(100),
    ]);

    const notices: Array<Record<string, unknown>> = [];
    for (const task of tasksResult.data ?? []) {
      if (!task.due_at) continue;
      const due = new Date(task.due_at);
      const overdue = due < now;
      notices.push({
        user_id: auth.user.id,
        kind: overdue ? "task_overdue" : "task_due",
        title: overdue ? "Task overdue" : "Task deadline approaching",
        body: overdue ? `"${task.title}" is past its deadline.` : `"${task.title}" is due within the next 24 hours.`,
        href: "/tasks",
        dedupe_key: `${overdue ? "overdue" : "due"}:${task.id}:${due.toISOString().slice(0, 10)}`,
      });
    }
    for (const exam of examsResult.data ?? []) {
      notices.push({
        user_id: auth.user.id,
        kind: "exam_reminder",
        title: "Upcoming examination",
        body: `You have an examination scheduled for ${new Date(exam.starts_at).toLocaleString()}.`,
        href: "/exams",
        dedupe_key: `exam:${exam.id}:${new Date(exam.starts_at).toISOString().slice(0, 10)}`,
      });
    }

    for (const session of sessionsResult.data ?? []) {
      notices.push({
        user_id: auth.user.id,
        kind: "upcoming_session",
        title: "Upcoming study session",
        body: `"${session.title}" is scheduled for ${new Date(session.starts_at).toLocaleString()}.`,
        href: "/timetable",
        dedupe_key: `session:${session.id}:${new Date(session.starts_at).toISOString().slice(0, 10)}`,
      });
    }

    if (notices.length) {
      const { error: insertError } = await db.from("notifications")
        .upsert(notices, { onConflict: "dedupe_key", ignoreDuplicates: true });
      if (insertError) setError(insertError.message);
    }
    await load();
  }, [load]);

  useEffect(() => {
    void load();
    void checkReminders();
    const db = createClient();

    // Give every effect instance its own channel topic. This avoids reusing a
    // channel that may still be subscribed while React is remounting effects
    // (notably during Next.js development / React Strict Mode).
    const channelTopic = `khalid-study-notifications-${crypto.randomUUID()}`;
    const channel = db.channel(channelTopic)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications" },
        () => {
          void load();
        }
      )
      .subscribe();
    const interval = window.setInterval(() => void checkReminders(), 5 * 60 * 1000);
    return () => {
      window.clearInterval(interval);
      void db.removeChannel(channel);
    };
  }, [load, checkReminders]);

  async function markRead(id: string) {
    const readAt = new Date().toISOString();
    const { error: updateError } = await createClient()
      .from("notifications").update({ read_at: readAt }).eq("id", id);
    if (updateError) setError(updateError.message);
    else {
      setItems((current) => current.map((item) => item.id === id ? { ...item, read_at: readAt } : item));
      setUnreadCount((current) => Math.max(0, current - 1));
    }
  }

  async function markAllRead() {
    const readAt = new Date().toISOString();
    const { error: updateError } = await createClient().from("notifications")
      .update({ read_at: readAt }).is("read_at", null);
    if (updateError) setError(updateError.message);
    else {
      setItems((current) => current.map((item) => ({ ...item, read_at: item.read_at ?? readAt })));
      setUnreadCount(0);
    }
  }

  return (
    <div className={`notification-center ${compact ? "compact" : ""}`}>
      <button type="button" className="btn ghost notification-trigger"
        aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
        aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <Bell size={17} />
        {unread > 0 && <span className="notification-count">{unread > 99 ? "99+" : unread}</span>}
      </button>
      {open && (
        <div className="notification-popover" role="dialog" aria-label="Recent notifications">
          <div className="notification-popover-head">
            <div><strong>Notifications</strong><span>{unread} unread</span></div>
            {unread > 0 && <button type="button" onClick={markAllRead}><CheckCheck size={14}/> Mark all read</button>}
          </div>
          {error && <p className="notification-error">{error}</p>}
          {items.length === 0 ? <p className="notification-empty">You're all caught up.</p> : items.map((item) => (
            <div className={`notification-item ${item.read_at ? "" : "unread"}`} key={item.id}>
              <span className="notification-dot" />
              <div className="notification-item-content">
                <strong>{item.title}</strong>
                {item.body && <p>{item.body}</p>}
                <small>{new Date(item.created_at).toLocaleString()}</small>
                <div className="notification-item-actions">
                  {item.href && <Link href={item.href} onClick={() => { setOpen(false); if (!item.read_at) void markRead(item.id); }}>Open <ExternalLink size={12}/></Link>}
                  {!item.read_at && <button type="button" onClick={() => void markRead(item.id)}>Mark read</button>}
                </div>
              </div>
            </div>
          ))}
          <Link className="notification-view-all" href="/notifications" onClick={() => setOpen(false)}>View all notifications</Link>
        </div>
      )}
    </div>
  );
}

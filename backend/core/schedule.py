"""Gives each person the next free slot in a job's interview window. Same rules as src/lib/schedule.js."""
from datetime import date, datetime, time, timedelta


def plan_interviews(window, people, job_id, taken, now):
    """taken: (job_id, date, start, end) for every interview the company has. Returns (slots, left)."""
    queue, slots = list(people), []
    day, last = date.fromisoformat(window['from']), date.fromisoformat(window['to'])
    opens, closes = time.fromisoformat(window['start']), time.fromisoformat(window['end'])
    size = timedelta(minutes=max(5, int(window['minutes'])))
    while day <= last and queue:
        busy = [t for t in taken if t[1] == day]
        count = sum(1 for t in busy if t[0] == job_id)
        at, close = datetime.combine(day, opens), datetime.combine(day, closes)
        while at + size <= close and queue and count < int(window['perDay']):
            start, end = at.time(), (at + size).time()
            if at > now and not any(t[2] < end and start < t[3] for t in busy):
                slots.append((queue.pop(0), day, start, end))
                count += 1
            at += size
        day += timedelta(days=1)
    return slots, queue

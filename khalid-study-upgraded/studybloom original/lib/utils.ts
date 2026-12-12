export function greeting() { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }
export function initials(name?: string | null) { return (name || 'Student').trim().split(/\s+/).slice(0,2).map(x=>x[0]?.toUpperCase()).join('') || 'S'; }
export function formatDate(date: string | Date) { return new Intl.DateTimeFormat('en-NG',{weekday:'long',month:'long',day:'numeric'}).format(new Date(date)); }

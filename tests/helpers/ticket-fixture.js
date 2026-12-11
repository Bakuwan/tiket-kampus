export const memberA = { id: '1', unit_id: '10', role: 'member' };
export const memberA2 = { id: '2', unit_id: '10', role: 'member' };
export const memberB = { id: '3', unit_id: '20', role: 'member' };
export const adminA = { id: '4', unit_id: '10', role: 'admin' };
export const adminB = { id: '5', unit_id: '20', role: 'admin' };
export const validInput = { title: 'Proyektor rusak', category: 'Peralatan', location: 'Ruang 101', description: 'Proyektor tidak menyala.' };

export function memoryRepository() {
  const units = { 1: '10', 2: '10', 3: '20' };
  const names = { 1: 'Sari Anggota', 2: 'Budi Anggota', 3: 'Dewi Anggota' };
  const rows = new Map(['1', '2', '3'].map((id) => [id, {
    id, reporter_id: id, reporter_name: names[id], ...validInput, status: 'open', created_at: new Date().toISOString(),
  }]));
  const visible = (actor, row) => row && units[row.reporter_id] === actor.unit_id
    && (actor.role === 'admin' || row.reporter_id === actor.id);
  return {
    rows,
    async list({ actor, status }) {
      return structuredClone([...rows.values()].filter((row) => visible(actor, row) && (!status || row.status === status)));
    },
    async findById({ actor, id }) {
      const row = rows.get(id);
      return visible(actor, row) ? structuredClone(row) : null;
    },
    async create({ actor, values }) {
      if (units[actor.id] !== actor.unit_id) return null;
      const id = String(rows.size + 1);
      const row = { id, reporter_id: actor.id, ...values, status: 'open', created_at: new Date().toISOString() };
      rows.set(id, row);
      return structuredClone(row);
    },
    async updateStatus({ actor, id, from, to }) {
      const row = rows.get(id);
      if (!visible(actor, row) || row.status !== from) return null;
      row.status = to;
      return structuredClone(row);
    },
  };
}

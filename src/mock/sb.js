const day = 864e5
const now = Date.now()
const members = [
  { id: 'm1', full_name: 'Test Member One', phone: '01000000001', year: 'الأولى', department: 'محاسبة', status: 'accepted', photo_path: null, birth_date: '2004-03-12', created_at: new Date(now - 40 * day).toISOString(), graduated_year: null },
  { id: 'm2', full_name: 'Test Member Two', phone: '01000000002', year: 'الثانية', department: 'إدارة', status: 'accepted', photo_path: null, birth_date: '2003-12-02', created_at: new Date(now - 20 * day).toISOString(), graduated_year: null },
  { id: 'm3', full_name: 'Test Member Three', phone: '01000000003', year: 'الرابعة', department: 'اقتصاد', status: 'new', photo_path: null, birth_date: '2002-07-19', created_at: new Date(now - 2 * day).toISOString(), graduated_year: null },
]
const data = {
  members,
  events: [{ id: 'e1', kind: 'meeting', title: 'اجتماع الأسرة', event_date: '2026-12-05', event_time: '19:00', place: 'جمعية جنود المسيح' }],
  resource_items: [{ id: 'r1', category: 'audio', title: 'ترنيمة', url: '', path: null, description: 'تسجيل' }],
  verses: [{ id: 'v1', text: 'رَبِّ إِنِّي أَحْبَبْتُ', ref: 'مز 26' }],
  notes: [{ id: 'n1', member_id: 'm1', kind: 'call', note: 'ملاحظة', created_at: new Date().toISOString() }],
  forms: [{ id: 'f1', title: 'استمارة', description: 'وصف', active: true }],
  quizzes: [{ id: 'q1', title: 'اختبار', active: true }],
}
const ok = (t) => ({ data: data[t] || [], error: null, count: (data[t] || []).length })
function builder(table) {
  const self = {}
  const chain = ['select', 'insert', 'update', 'delete', 'upsert', 'eq', 'neq', 'in', 'is', 'not', 'or', 'order', 'limit', 'range', 'filter', 'match', 'gte', 'lte', 'ilike', 'like', 'contains', 'csv', 'abortSignal']
  chain.forEach((k) => { self[k] = () => self })
  self.maybeSingle = () => Promise.resolve({ data: (data[table] || [])[0] || null, error: null })
  self.single = () => Promise.resolve({ data: (data[table] || [])[0] || null, error: null })
  self.then = (res) => Promise.resolve(ok(table)).then(res)
  return self
}
const rpcData = {
  is_staff: true, is_amin: true, staff_entry_requests: [], staff_linked_members: ['m1'],
  staff_member_activity_v2: [{ member_id: 'm1', last_ping: new Date().toISOString(), away: false, device: 'Android' }],
  staff_device_requests: [], story_list: [{ id: 's1', title: 'قصة اليوم', ref: 'متى 5:9', summary: 'طوبى لصانعي السلام', lesson: 'السلام', day: new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }) }], story_admin: [], story_of_day: [{ id: 's1', title: 'قصة اليوم', ref: 'متى 5:9', summary: 'طوبى لصانعي السلام لأنهم أبناء الله يُدعَون.', lesson: 'السلام' }],
}
export const isConfigured = true
export const supabase = {
  auth: {
    getSession: async () => ({ data: { session: { user: { id: 'u1', email: 'admin@example.com' } } }, error: null }),
    getUser: async () => ({ data: { user: { id: 'u1', email: 'admin@example.com' } }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    signInWithPassword: async () => ({ data: {}, error: null }),
    signOut: async () => ({ error: null }),
  },
  from: builder,
  rpc: async (name) => ({ data: name in rpcData ? rpcData[name] : [], error: null }),
  storage: {
    from: () => ({
      createSignedUrl: async () => ({ data: { signedUrl: '' }, error: null }),
      createSignedUrls: async () => ({ data: [], error: null }),
      getPublicUrl: () => ({ data: { publicUrl: '' } }),
      upload: async () => ({ data: {}, error: null }),
      remove: async () => ({ data: {}, error: null }),
      list: async () => ({ data: [], error: null }),
    }),
  },
  channel: () => ({ on: () => ({ subscribe: () => ({}) }), subscribe: () => ({}), unsubscribe: () => {} }),
}

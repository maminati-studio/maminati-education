// Isolated demo test. No network or persistent data.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const storage = new Map();
const localStorage = {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
  removeItem: key => storage.delete(key)
};
const context = vm.createContext({
  window: {}, localStorage, crypto: require('node:crypto').webcrypto,
  document: {readyState: 'loading', addEventListener() {}}, setTimeout, clearTimeout
});
for (const name of ['config.js', 'kisi-data.js', 'demo-backend.js']) {
  const text = fs.readFileSync(path.join(__dirname, 'assets/js', name), 'utf8');
  vm.runInContext(text, context, {filename: name});
}
assert.equal(context.window.CONFIG.DEMO_MODE, true);
const db = context.window.supabase.createClient();
async function rpc(method, args = {}) {
  const result = await db.rpc(method, args);
  assert.equal(result.error, null, result.error?.message || method);
  return result.data;
}
async function login(email, password) {
  const result = await db.auth.signInWithPassword({email, password});
  assert.equal(result.error, null);
  assert.equal(result.data.user.email, email);
}
async function run() {
  await login('siswa@contoh.id', 'demo1234');
  const params = {p_exam: 'e-mini'};
  const id = await rpc('start_attempt', params);
  const attempt = {p_attempt: id};
  const {questions} = await rpc('get_attempt', attempt);
  assert.equal(questions.length, 12);
  for (const [n, q] of questions.entries()) {
    await rpc('save_answer', {...attempt, p_question: q.id, p_option: q.options[0].id, p_doubtful: n === 0});
  }
  assert.equal(await rpc('start_attempt', params), id);
  const resumed = await rpc('get_attempt', attempt);
  assert.equal(resumed.questions[0].doubtful, true);
  assert.ok(resumed.questions.every(q => q.answer === q.options[0].id));
  await rpc('finish_attempt', attempt);
  const review = await rpc('get_attempt_review', attempt);
  assert.equal(review.questions.length, 12);
  assert.ok(review.questions.every(q => q.explanation));
  assert.equal(review.score_total, review.questions.reduce((sum, q) => sum + q.options[0].points, 0));
  await db.auth.signOut();
  await login('admin@contoh.id', 'admin1234');
  const accounts = await rpc('admin_list_accounts');
  assert.ok(accounts.some(a => a.role === 'siswa'));
  const pack = require('./contoh/paket-soal-contoh.json');
  assert.equal(pack.format, 'bimbel-paket');
  assert.equal(pack.questions.length, 3);
  console.log('PASS: 12 answers, resume, grading, admin view and sample package');
}
run().catch(error => { console.error(error); process.exitCode = 1; });

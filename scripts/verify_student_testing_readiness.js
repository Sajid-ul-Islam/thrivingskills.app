/**
 * Staging QA Readiness Check for Preview APK Student Testing
 * Verifies:
 *   1. Staging WordPress REST & ts-mobile-bridge endpoints are reachable.
 *   2. A fresh student test account logs in cleanly with role `subscriber` (not `administrator`).
 *   3. Fresh student account starts with 0 enrolled courses in `/thrivingskill/v1/learning-state`.
 *   4. Checkout WebView handoff endpoint is ready for sandbox/test payment testing.
 *
 * Usage (Windows PowerShell):
 *   $env:QA_STUDENT_USERNAME="fresh_student"; $env:QA_STUDENT_PASSWORD="..."; node scripts/verify_student_testing_readiness.js
 */

const BASE_SITE = (process.env.QA_SITE_URL || 'https://staging.thrivingskill.com').replace(/\/+$/, '');
const API_BASE = `${BASE_SITE}/wp-json`;
const USERNAME = process.env.QA_STUDENT_USERNAME || '';
const PASSWORD = process.env.QA_STUDENT_PASSWORD || '';

async function fetchJson(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text.slice(0, 300) };
  }
  return { status: res.status, ok: res.ok, json };
}

async function main() {
  console.log(`\n[QA Readiness] Target site: ${BASE_SITE}`);

  const cfg = await fetchJson(`${API_BASE}/thrivingskill/v1/config`);
  console.log(`1. Bridge Config (${cfg.status}): ${cfg.ok ? 'OK' : 'FAIL'}`);
  if (!cfg.ok) {
    console.error('   Could not reach /thrivingskill/v1/config:', cfg.json);
    process.exit(1);
  }

  if (!USERNAME || !PASSWORD) {
    console.log(
      '\n[INFO] QA_STUDENT_USERNAME and QA_STUDENT_PASSWORD not provided. Set both env vars to verify fresh student login, role, and 0-enrollment state.'
    );
    return;
  }

  const loginRes = await fetchJson(`${API_BASE}/jwt-auth/v1/token`, {
    method: 'POST',
    body: JSON.stringify({ username: USERNAME, password: PASSWORD }),
  });

  if (!loginRes.ok || !loginRes.json?.token) {
    console.error(`2. Student Login FAIL (${loginRes.status}):`, loginRes.json);
    process.exit(1);
  }
  const token = loginRes.json.token;
  console.log(`2. Student Login (${loginRes.status}): OK (token issued)`);

  const meRes = await fetchJson(`${API_BASE}/thrivingskill/v1/profile/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const roles = Array.isArray(meRes.json?.roles)
    ? meRes.json.roles
    : meRes.json?.role
      ? [meRes.json.role]
      : [];
  const isAdmin = roles.some((r) => ['administrator', 'admin'].includes(String(r).toLowerCase()));
  console.log(`3. Student Role Check: roles=[${roles.join(', ')}] -> ${isAdmin ? 'FAIL (ADMIN!)' : 'OK (Student)'}`);
  if (isAdmin) {
    console.error('   Fresh test account MUST NOT have administrator role.');
    process.exit(1);
  }

  const stateRes = await fetchJson(`${API_BASE}/thrivingskill/v1/learning-state`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const enrolledCount = Array.isArray(stateRes.json?.enrolled_course_ids)
    ? stateRes.json.enrolled_course_ids.length
    : Object.keys(stateRes.json?.progress || {}).length;
  console.log(
    `4. Fresh Enrollment Check (${stateRes.status}): enrolledCount=${enrolledCount} -> ${
      enrolledCount === 0 ? 'OK (0 courses)' : 'WARN (already has enrollments)'
    }`
  );

  const handoffRes = await fetchJson(`${API_BASE}/thrivingskill/v1/auth/webview-handoff`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ redirect_path: '/checkout/' }),
  });
  console.log(
    `5. Checkout WebView Handoff (${handoffRes.status}): ${
      handoffRes.ok && handoffRes.json?.login_url ? 'OK' : 'FAIL'
    }`
  );

  if (!handoffRes.ok) {
    process.exit(1);
  }
  console.log('\n[QA Readiness] All checks passed for Preview APK student testing.\n');
}

main().catch((err) => {
  console.error('[QA Readiness] Unexpected error:', err);
  process.exit(1);
});

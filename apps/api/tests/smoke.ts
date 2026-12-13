import assert from 'node:assert/strict';

function extractOtpFromEmailText(text: string): string {
  const match = text.match(/\b(\d{6})\b/);
  assert(match, `Expected 6-digit OTP in email text: ${text}`);
  return match[1];
}

function extractCookies(setCookieHeaders: string[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const header of setCookieHeaders) {
    const [pair] = header.split(';');
    const idx = pair.indexOf('=');
    if (idx > 0) {
      map[pair.slice(0, idx).trim()] = decodeURIComponent(pair.slice(idx + 1).trim());
    }
  }
  return map;
}

class CookieClient {
  private cookies: Record<string, string> = {};

  constructor(private readonly baseUrl: string) {}

  async request<T = unknown>(
    path: string,
    options: { method?: string; body?: unknown; skipCsrf?: boolean } = {}
  ): Promise<{ status: number; json: { success?: boolean; data?: T; error?: { code: string; message: string } } }> {
    const method = (options.method || 'GET').toUpperCase();
    const headers: Record<string, string> = {};
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    const cookieStr = Object.entries(this.cookies)
      .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
      .join('; ');
    if (cookieStr) {
      headers['Cookie'] = cookieStr;
    }
    if (!options.skipCsrf && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      if (this.cookies['taskflow_csrf']) {
        headers['X-CSRF-Token'] = this.cookies['taskflow_csrf'];
      }
    }

    const res = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    const getSetCookie = (res.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie;
    const rawSetCookies = typeof getSetCookie === 'function' ? getSetCookie.call(res.headers) : [];
    const parsed = extractCookies(rawSetCookies);
    Object.assign(this.cookies, parsed);

    const json = (await res.json()) as {
      success?: boolean;
      data?: T;
      error?: { code: string; message: string };
    };
    return { status: res.status, json };
  }
}

async function runTests() {
  // Configure memory mail adapter BEFORE importing env/server modules
  process.env.EMAIL_TRANSPORT = 'memory';
  process.env.GMAIL_USER = 'taskflow-owner@gmail.com';

  const { createServer } = await import('../src/server.js');
  const { prisma } = await import('../src/prisma.js');
  const { testMailOutbox } = await import('../src/modules/mail/mail.service.js');

  const app = createServer();
  const server = app.listen(0);
  const address = server.address();
  assert(address && typeof address === 'object', 'Server failed to bind');
  const baseUrl = `http://127.0.0.1:${address.port}/api/v1`;

  const suffix = Date.now();
  const creatorEmail = `smoke_creator_${suffix}@taskflow.test`;
  const assigneeEmail = `smoke_assignee_${suffix}@taskflow.test`;

  try {
    console.log('1. Testing /health and /ready...');
    const healthRes = await fetch(`${baseUrl}/health`);
    assert.equal(healthRes.status, 200);
    const readyRes = await fetch(`${baseUrl}/ready`);
    assert.equal(readyRes.status, 200);
    const readyData = (await readyRes.json()) as { database: { status: string } };
    assert.equal(readyData.database.status, 'connected');

    console.log('2. Testing Registration, 6-Digit Email OTP, Brute-Force Lockout, Login & CSRF...');
    const creator = new CookieClient(baseUrl);
    const regCreator = await creator.request<{ email: string }>('/account/register', {
      method: 'POST',
      body: { email: creatorEmail, password: 'Password123', displayName: 'Smoke Creator' },
    });
    assert.equal(regCreator.status, 201);
    // Ensure raw OTP is NOT leaked in JSON response
    assert.equal('devVerificationToken' in (regCreator.json.data as Record<string, unknown>), false);

    const creatorMail = testMailOutbox.find((m) => m.to === creatorEmail);
    assert(creatorMail, 'Expected verification OTP email in outbox');
    const firstOtp = extractOtpFromEmailText(creatorMail.text);

    // Login before email verification must be rejected (403)
    const unverifiedLogin = await creator.request('/sessions', {
      method: 'POST',
      body: { email: creatorEmail, password: 'Password123' },
    });
    assert.equal(unverifiedLogin.status, 403);

    // Wrong OTP should fail and invalidate after 5 attempts
    const wrongOtp = firstOtp === '000000' ? '111111' : '000000';
    for (let attempt = 1; attempt <= 5; attempt++) {
      const badRes = await creator.request('/account/verify-email', {
        method: 'POST',
        body: { email: creatorEmail, otp: wrongOtp },
      });
      assert.equal(badRes.status, 400);
    }

    // Even the previously valid OTP must now be invalidated after 5 failed attempts
    const exhaustedRes = await creator.request('/account/verify-email', {
      method: 'POST',
      body: { email: creatorEmail, otp: firstOtp },
    });
    assert.equal(exhaustedRes.status, 400);

    // Resend OTP generates a fresh 6-digit code
    const resendRes = await creator.request('/account/email-verification/resend', {
      method: 'POST',
      body: { email: creatorEmail },
    });
    assert.equal(resendRes.status, 200);
    const creatorMail2 = [...testMailOutbox].reverse().find((m) => m.to === creatorEmail);
    assert(creatorMail2, 'Expected resent OTP email in outbox');
    const secondOtp = extractOtpFromEmailText(creatorMail2.text);

    // Verify email with fresh OTP
    const verifyCreator = await creator.request('/account/verify-email', {
      method: 'POST',
      body: { email: creatorEmail, otp: secondOtp },
    });
    assert.equal(verifyCreator.status, 200);

    // Login after verification succeeds
    const loginCreator = await creator.request<{ id: string }>('/sessions', {
      method: 'POST',
      body: { email: creatorEmail, password: 'Password123' },
    });
    assert.equal(loginCreator.status, 200);
    const creatorId = loginCreator.json.data!.id;

    // Register & verify assignee via OTP
    const assignee = new CookieClient(baseUrl);
    const regAssignee = await assignee.request('/account/register', {
      method: 'POST',
      body: { email: assigneeEmail, password: 'Password123', displayName: 'Smoke Assignee' },
    });
    assert.equal(regAssignee.status, 201);
    const assigneeMail = testMailOutbox.find((m) => m.to === assigneeEmail);
    assert(assigneeMail, 'Expected assignee OTP email in outbox');
    const assigneeOtp = extractOtpFromEmailText(assigneeMail.text);

    const verifyAssignee = await assignee.request('/account/verify-email', {
      method: 'POST',
      body: { email: assigneeEmail, otp: assigneeOtp },
    });
    assert.equal(verifyAssignee.status, 200);
    const loginAssignee = await assignee.request<{ id: string }>('/sessions', {
      method: 'POST',
      body: { email: assigneeEmail, password: 'Password123' },
    });
    assert.equal(loginAssignee.status, 200);
    const assigneeId = loginAssignee.json.data!.id;

    // CSRF protection test: mutating request without X-CSRF-Token must fail with 403
    const csrfBlocked = await creator.request('/tasks', {
      method: 'POST',
      skipCsrf: true,
      body: { title: 'Should Fail CSRF' },
    });
    assert.equal(csrfBlocked.status, 403);

    console.log('3. Testing Contacts & Messaging access rules...');
    // Messaging before accepted contact must fail
    const convBeforeContact = await creator.request('/conversations', {
      method: 'POST',
      body: { participantUserId: assigneeId },
    });
    assert.equal(convBeforeContact.status, 403);

    // Send & accept contact request
    const sendReq = await creator.request<{ id: string }>('/contact-requests', {
      method: 'POST',
      body: { email: assigneeEmail },
    });
    assert.equal(sendReq.status, 201);
    const acceptReq = await assignee.request(`/contact-requests/${sendReq.json.data!.id}/accept`, {
      method: 'POST',
    });
    assert.equal(acceptReq.status, 200);

    // Start conversation & send message
    const createConv = await creator.request<{ id: string }>('/conversations', {
      method: 'POST',
      body: { participantUserId: assigneeId },
    });
    assert.equal(createConv.status, 201);
    const convId = createConv.json.data!.id;

    const sendMsg = await creator.request(`/conversations/${convId}/messages`, {
      method: 'POST',
      body: { content: 'Hello from smoke test!' },
    });
    assert.equal(sendMsg.status, 201);

    console.log('4. Testing Task Creation, Assignment, Submission, Withdrawal, Review & Reopen...');
    const createTask = await creator.request<{
      id: string;
      assignments: Array<{ id: string; assigneeId: string }>;
    }>('/tasks', {
      method: 'POST',
      body: {
        title: 'Smoke Test Deliverable',
        description: 'Testing full lifecycle',
        priority: 'HIGH',
        visibility: 'FULL_PROGRESS',
        assigneeUserIds: [assigneeId],
      },
    });
    assert.equal(createTask.status, 201);
    const taskId = createTask.json.data!.id;
    const assignmentId = createTask.json.data!.assignments[0].id;

    // Assignee cannot edit shared task details (Rule 1)
    const assigneeEditBlocked = await assignee.request(`/tasks/${taskId}`, {
      method: 'PATCH',
      body: { title: 'Hacked Title' },
    });
    assert.equal(assigneeEditBlocked.status, 403);

    // Assignee accepts & starts work & submits
    assert.equal(
      (await assignee.request(`/assignments/${assignmentId}/accept`, { method: 'POST' })).status,
      200
    );
    assert.equal(
      (
        await assignee.request(`/assignments/${assignmentId}/progress`, {
          method: 'PATCH',
          body: { status: 'IN_PROGRESS' },
        })
      ).status,
      200
    );

    const sub1 = await assignee.request<{ id: string }>(`/assignments/${assignmentId}/submissions`, {
      method: 'POST',
      body: { comment: 'First draft' },
    });
    assert.equal(sub1.status, 201);

    // Withdraw before review (Rule 35-36)
    assert.equal(
      (await assignee.request(`/submissions/${sub1.json.data!.id}/withdraw`, { method: 'POST' }))
        .status,
      200
    );

    // Reviewing a withdrawn submission must fail (Rule 36)
    const reviewWithdrawn = await creator.request(`/submissions/${sub1.json.data!.id}/reviews`, {
      method: 'POST',
      body: { decision: 'APPROVED', feedbackComment: 'Late' },
    });
    assert.equal(reviewWithdrawn.status, 409);

    // Resubmit & approve
    const sub2 = await assignee.request<{ id: string }>(`/assignments/${assignmentId}/submissions`, {
      method: 'POST',
      body: { comment: 'Final version' },
    });
    assert.equal(sub2.status, 201);

    // Non-creator cannot approve (Rule 49)
    const selfApproveBlocked = await assignee.request(
      `/submissions/${sub2.json.data!.id}/reviews`,
      {
        method: 'POST',
        body: { decision: 'APPROVED', feedbackComment: 'Self' },
      }
    );
    assert.equal(selfApproveBlocked.status, 403);

    // Creator approves
    const creatorApprove = await creator.request(`/submissions/${sub2.json.data!.id}/reviews`, {
      method: 'POST',
      body: { decision: 'APPROVED', feedbackComment: 'Looks great!' },
    });
    assert.equal(creatorApprove.status, 201);

    // Verify task is 100% completed, then reopen (Rule 52-53)
    const detailCompleted = await creator.request<{ isCompleted: boolean; cycleNumber: number }>(
      `/tasks/${taskId}`
    );
    assert.equal(detailCompleted.json.data!.isCompleted, true);
    assert.equal(detailCompleted.json.data!.cycleNumber, 1);

    const reopened = await creator.request<{ isCompleted: boolean; cycleNumber: number }>(
      `/tasks/${taskId}/reopen`,
      { method: 'POST' }
    );
    assert.equal(reopened.status, 200);
    assert.equal(reopened.json.data!.isCompleted, false);
    assert.equal(reopened.json.data!.cycleNumber, 2);

    console.log('5. Testing Soft-Delete & 7-Day Restore + Account Deletion Block...');
    // Creator account deletion must be blocked while unresolved task exists (Rule 50)
    const deleteAcctBlocked = await creator.request('/account/me', { method: 'DELETE' });
    assert.equal(deleteAcctBlocked.status, 409);

    // Soft-delete & restore task
    assert.equal((await creator.request(`/tasks/${taskId}`, { method: 'DELETE' })).status, 200);
    assert.equal(
      (
        await creator.request(`/tasks/${taskId}/restore`, {
          method: 'POST',
          body: { notifyAssignees: true, resumeNotificationSchedule: true },
        })
      ).status,
      200
    );

    console.log('6. Testing Contact Removal Preserves Message History & Disables New Sends...');
    const contactsList = await creator.request<Array<{ contactId: string }>>('/contacts');
    assert.equal(contactsList.status, 200);
    const contactId = contactsList.json.data![0].contactId;
    assert.equal((await creator.request(`/contacts/${contactId}`, { method: 'DELETE' })).status, 200);

    // Historical messages still readable
    const historyMsgs = await creator.request<Array<{ content: string }>>(
      `/conversations/${convId}/messages`
    );
    assert.equal(historyMsgs.status, 200);
    assert.equal(historyMsgs.json.data!.length, 1);

    // Sending new message blocked
    const sendAfterRemoval = await creator.request(`/conversations/${convId}/messages`, {
      method: 'POST',
      body: { content: 'Should fail' },
    });
    assert.equal(sendAfterRemoval.status, 403);

    console.log('7. Testing Dashboard, Notifications & Activity Endpoints...');
    assert.equal((await creator.request('/dashboard/summary')).status, 200);
    const notifs = await creator.request<Array<{ id: string }>>('/notifications');
    assert.equal(notifs.status, 200);
    assert(notifs.json.data!.length > 0, 'Expected delivered notifications');
    assert.equal((await creator.request('/activity')).status, 200);

    console.log('8. Cleaning up smoke test records...');
    await prisma.task.deleteMany({ where: { id: taskId } });
    await prisma.conversation.deleteMany({ where: { id: convId } });
    await prisma.contactRequest.deleteMany({
      where: { senderId: { in: [creatorId, assigneeId] } },
    });
    await prisma.user.deleteMany({ where: { id: { in: [creatorId, assigneeId] } } });

    console.log('✅ ALL FULL-STACK INTEGRATION TESTS PASSED!');
  } finally {
    server.close();
    await prisma.$disconnect();
  }
}

runTests().catch((err) => {
  console.error('❌ Smoke test failed:', err);
  process.exit(1);
});

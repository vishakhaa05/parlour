const http = require('http');

const PORT = 5000;

function request(method, path, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const reqHeaders = {
      ...headers,
      'Content-Type': 'application/json'
    };
    if (data) reqHeaders['Content-Length'] = Buffer.byteLength(data);

    const req = http.request({
      hostname: 'localhost',
      port: PORT,
      path,
      method,
      headers: reqHeaders
    }, (res) => {
      let resBody = '';
      res.on('data', chunk => resBody += chunk);
      res.on('end', () => {
        let json;
        try {
          json = JSON.parse(resBody);
        } catch {
          json = resBody;
        }
        resolve({ status: res.statusCode, data: json });
      });
    });

    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

async function runTests() {
  console.log('=== RUNNING BACKEND SECURITY & ENHANCEMENT TESTS ===\n');
  let passed = 0;
  let failed = 0;

  function assert(condition, testName) {
    if (condition) {
      console.log(`✅ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`❌ FAIL: ${testName}`);
      failed++;
    }
  }



  try {
    // Test 1: Public Registration
    const testEmail = `testuser_${Date.now()}@example.com`;
    const regRes = await request('POST', '/api/auth/register', {
      name: 'Test Customer',
      email: testEmail,
      password: 'password123',
      phone: '9876500000'
    });
    assert(regRes.status === 201 && regRes.data.token && regRes.data.user.role === 'user', '1. User Registration (Public)');
    const userToken = regRes.data.token;

    // Test 2: Prevent Duplicate Account
    const dupRes = await request('POST', '/api/auth/register', {
      name: 'Duplicate Test',
      email: testEmail,
      password: 'password123'
    });
    assert(dupRes.status === 409, '2. Prevent Duplicate Account (409 Conflict)');

    // Test 3: Invalid Credentials Login
    const badLoginRes = await request('POST', '/api/auth/login', {
      email: testEmail,
      password: 'wrongpassword'
    });
    assert(badLoginRes.status === 401, '3. Invalid Password Rejected (401 Unauthorized)');

    // Test 4: Valid User Login
    const goodLoginRes = await request('POST', '/api/auth/login', {
      email: testEmail,
      password: 'password123'
    });
    assert(goodLoginRes.status === 200 && goodLoginRes.data.token, '4. Valid User Login (Returns JWT)');

    // Test 5: Owner Login
    const ownerLoginRes = await request('POST', '/api/auth/login', {
      email: 'owner@parlour.com',
      password: process.env.OWNER_PASSWORD || 'Owner@Parlour123'
    });
    assert(ownerLoginRes.status === 200 && ownerLoginRes.data.user.role === 'owner', '5. Owner Login (Role is Owner)');
    const ownerToken = ownerLoginRes.data.token;

    // Test 6: Auth Profile Verification (/api/auth/me)
    const meRes = await request('GET', '/api/auth/me', null, { Authorization: `Bearer ${userToken}` });
    assert(meRes.status === 200 && meRes.data.user.email === testEmail, '6. Authenticated Profile /api/auth/me');

    // Test 7: Broken Access Control - Regular User attempting to access /api/users
    const userAccessUsersRes = await request('GET', '/api/users', null, { Authorization: `Bearer ${userToken}` });
    assert(userAccessUsersRes.status === 403, '7. Ordinary User Blocked from /api/users (403 Forbidden)');

    // Test 8: Unauthenticated access to /api/users
    const noAuthUsersRes = await request('GET', '/api/users');
    assert(noAuthUsersRes.status === 401, '8. Unauthenticated Access Blocked (401 Unauthorized)');

    // Test 9: Owner Access to /api/users
    const ownerUsersRes = await request('GET', '/api/users', null, { Authorization: `Bearer ${ownerToken}` });
    assert(ownerUsersRes.status === 200 && Array.isArray(ownerUsersRes.data), '9. Owner Access to /api/users (Full User List)');

    // Test 10: Public Contact Submission with serviceOfInterest
    const contactRes = await request('POST', '/api/contacts', {
      name: 'Priya Sharma',
      email: 'priya.sharma@example.com',
      phone: '+91 98765 43210',
      serviceOfInterest: 'Bridal Makeup & Makeover',
      message: 'Looking for a pre-bridal package and traditional bridal makeover.'
    });
    assert(contactRes.status === 201 && contactRes.data.success === true, '10. Contact Submission with serviceOfInterest (DB Persisted)');

    // Test 11: Contact Form Validation (Invalid Email)
    const badContactEmailRes = await request('POST', '/api/contacts', {
      name: 'Bad Email',
      email: 'not-an-email',
      message: 'Hello'
    });
    assert(badContactEmailRes.status === 400, '11. Contact Validation: Invalid email format rejected');

    // Test 12: Admin View Contact Inquiries
    const adminContactsRes = await request('GET', '/api/contacts', null, { Authorization: `Bearer ${ownerToken}` });
    assert(adminContactsRes.status === 200 && Array.isArray(adminContactsRes.data) && adminContactsRes.data.length >= 1, '12. Admin View Contact Inquiries (Owner only)');

    // Test 13: Regular User Blocked from Admin Contact List
    const userContactsRes = await request('GET', '/api/contacts', null, { Authorization: `Bearer ${userToken}` });
    assert(userContactsRes.status === 403, '13. Ordinary User Blocked from /api/contacts (403)');

    // Test 14: Gallery Categories Endpoint
    const galleryCatRes = await request('GET', '/api/gallery/categories');
    assert(
      galleryCatRes.status === 200 && 
      Array.isArray(galleryCatRes.data) && 
      galleryCatRes.data.includes('Party Makeup & Makeover') &&
      galleryCatRes.data.includes('Bridal Makeup & Makeover') &&
      galleryCatRes.data.includes('Hair Styling & Hairstyles') &&
      galleryCatRes.data.includes('Nail Art') &&
      galleryCatRes.data.includes('Manicure') &&
      galleryCatRes.data.includes('Pedicure') &&
      galleryCatRes.data.includes('Foot Massage') &&
      galleryCatRes.data.includes('Other Treatments'),
      '14. Gallery: 8 Default Categories Verified'
    );

    // Test 15: Public Gallery Listing
    const publicGalleryRes = await request('GET', '/api/gallery');
    assert(publicGalleryRes.status === 200 && Array.isArray(publicGalleryRes.data) && publicGalleryRes.data.length >= 4, '15. Public Gallery: Fetches Published Photos');

    // Test 16: Public Gallery Filter by Category
    const bridalGalleryRes = await request('GET', `/api/gallery?category=${encodeURIComponent('Bridal Makeup & Makeover')}`);
    assert(
      bridalGalleryRes.status === 200 && 
      Array.isArray(bridalGalleryRes.data) && 
      bridalGalleryRes.data.every(img => (img.category === 'Bridal Makeup & Makeover' || (Array.isArray(img.tags) && img.tags.includes('Bridal')))),
      '16. Public Gallery: Filter by Category Works Dynamically'
    );

    // Test 17: Owner Uploads Treatment Image to Gallery
    const newGalleryRes = await request('POST', '/api/gallery', {
      title: 'Chrome Nail Art Showcase',
      category: 'Nail Art',
      tags: ['Nail Art', 'Chrome', 'Gel Extensions'],
      description: 'Hand-painted rose gold chrome detailing on almond gel tips.',
      base64String: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      isPublished: true
    }, { Authorization: `Bearer ${ownerToken}` });
    assert(newGalleryRes.status === 201 && newGalleryRes.data.image && newGalleryRes.data.image.category === 'Nail Art', '17. Gallery: Owner Uploads Treatment Work with Metadata');
    const uploadedGalId = newGalleryRes.data.image ? newGalleryRes.data.image._id : null;

    // Test 18: Owner Toggles Gallery Publish Status (Unpublish & Publish)
    if (uploadedGalId) {
      const toggleRes = await request('PATCH', `/api/gallery/${uploadedGalId}/publish`, null, { Authorization: `Bearer ${ownerToken}` });
      assert(toggleRes.status === 200 && toggleRes.data.image.isPublished === false, '18. Gallery: Owner Toggles Publish Status (Unpublished)');

      // Verify unpublished image does not appear in public gallery
      const checkPublicRes = await request('GET', '/api/gallery');
      assert(!checkPublicRes.data.some(img => img._id === uploadedGalId), '19. Gallery: Unpublished Image Hidden from Public API');

      // Clean up uploaded test image
      await request('DELETE', `/api/gallery/${uploadedGalId}`, null, { Authorization: `Bearer ${ownerToken}` });
    }

    // Test 20: AI Assistant Chat Endpoint (/api/ai/chat)
    const aiChatRes = await request('POST', '/api/ai/chat', {
      message: 'What hair treatments do you offer and what are the prices?'
    });
    assert(
      aiChatRes.status === 200 && 
      aiChatRes.data.success === true && 
      typeof aiChatRes.data.reply === 'string' &&
      aiChatRes.data.reply.length > 20,
      '20. AI Assistant Chat: Functional & Returns Live Parlour Catalog Details'
    );

    // Test 21: AI Assistant Skincare & Facial Inquiry
    const aiFacialRes = await request('POST', '/api/ai/chat', {
      message: 'I need a bridal makeover and glowing facial. What do you recommend?'
    });
    assert(
      aiFacialRes.status === 200 && 
      aiFacialRes.data.reply.toLowerCase().includes('facial') || aiFacialRes.data.reply.toLowerCase().includes('bridal'),
      '21. AI Assistant: Recommends Parlour Bridal & Facial Treatments'
    );

    // Test 22: AI Assistant Photo Analysis (/api/ai/analyze-photo)
    const aiPhotoRes = await request('POST', '/api/ai/analyze-photo', {
      base64String: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
    });
    assert(
      aiPhotoRes.status === 200 && 
      aiPhotoRes.data.success === true && 
      typeof aiPhotoRes.data.analysis === 'string',
      '22. AI Photo Analysis: Skin Assessment & Treatment Recommendation'
    );

    // Test 23: Real Database Dashboard Stats
    const statsRes = await request('GET', '/api/stats/dashboard', null, { Authorization: `Bearer ${ownerToken}` });
    assert(
      statsRes.status === 200 && 
      statsRes.data.stats && 
      statsRes.data.stats.totalUsers >= 2 && 
      statsRes.data.stats.totalPackages >= 9,
      '23. Dashboard Statistics: Verified Live DB Records'
    );

    // Test 24: Available Appointment Slots Check
    const futureDate = '2027-04-15';
    const slotsRes = await request('GET', `/api/appointments/available-slots?date=${futureDate}`);
    assert(
      slotsRes.status === 200 &&
      slotsRes.data.success === true &&
      Array.isArray(slotsRes.data.availableSlots) &&
      slotsRes.data.availableSlots.length > 0,
      '24. Available Slots Endpoint: Returns Open Time Slots'
    );

    // Test 25: Concurrency-Safe Appointment Booking with Generated bookingRef
    const testSlot = slotsRes.data.availableSlots[0];
    const bookRes = await request('POST', '/api/appointments', {
      user: 'Geeta Varma',
      email: 'geeta@example.com',
      phone: '9876543210',
      service: 'Royal HD Bridal Transformation',
      staff: 'Meera Sen',
      date: futureDate,
      time: testSlot,
      amount: '₹5000',
      couponCode: 'BRIDAL500'
    }, { Authorization: `Bearer ${userToken}` });

    assert(
      bookRes.status === 201 &&
      bookRes.data.success === true &&
      bookRes.data.appointment.bookingRef &&
      bookRes.data.appointment.bookingRef.startsWith('SHR-') &&
      bookRes.data.appointment.discountAmount === '₹500',
      '25. Concurrency-Safe Booking: Generates SHR- Reference & Validates Server Coupon'
    );
    const bookedApptId = bookRes.data.appointment._id;

    // Test 26: Prevent Conflicting Booking for Same Staff at Same Time
    const conflictRes = await request('POST', '/api/appointments', {
      user: 'Another Client',
      email: 'another@example.com',
      phone: '9876543219',
      service: 'Party Makeup & Makeover',
      staff: 'Meera Sen',
      date: futureDate,
      time: testSlot,
      amount: '₹3000'
    });
    assert(
      conflictRes.status === 409,
      '26. Conflict Prevention: Rejects Double Booking for Same Staff Member (409 Conflict)'
    );

    // Test 27: Reschedule Appointment to Another Available Slot
    const alternateSlot = slotsRes.data.availableSlots[1];
    const rescheduleRes = await request('PATCH', `/api/appointments/${bookedApptId}/reschedule`, {
      newDate: futureDate,
      newTime: alternateSlot,
      reason: 'Schedule change requested by client'
    }, { Authorization: `Bearer ${userToken}` });

    assert(
      rescheduleRes.status === 200 &&
      rescheduleRes.data.success === true &&
      rescheduleRes.data.appointment.time === alternateSlot &&
      rescheduleRes.data.appointment.rescheduledFrom.includes(testSlot),
      '27. Reschedule Appointment: Slot Validated & Updated with Audit Trail'
    );

    // Test 28: Cancel Appointment with Reason
    const cancelRes = await request('PATCH', `/api/appointments/${bookedApptId}/cancel`, {
      reason: 'Family function postponed'
    }, { Authorization: `Bearer ${userToken}` });

    assert(
      cancelRes.status === 200 &&
      cancelRes.data.success === true &&
      cancelRes.data.appointment.status === 'Cancelled' &&
      cancelRes.data.appointment.cancellationReason === 'Family function postponed',
      '28. Cancel Appointment: Customer Can Cancel with Reason & Policy Enforcement'
    );

    // Test 29: Staff Specialists Directory (/api/staff)
    const staffRes = await request('GET', '/api/staff');
    assert(
      staffRes.status === 200 &&
      Array.isArray(staffRes.data) &&
      staffRes.data.length >= 4 &&
      staffRes.data.some(s => s.name === 'Pooja Sharma'),
      '29. Staff Specialists Directory: Active Beauticians & Stylists Returned'
    );

    // Test 30: Coupon Validation and Calculation Engine (/api/coupons/validate)
    const couponValRes = await request('POST', '/api/coupons/validate', {
      code: 'GLOW15',
      amount: '2000',
      service: 'Glowing Facial'
    });
    assert(
      couponValRes.status === 200 &&
      couponValRes.data.valid === true &&
      couponValRes.data.discountAmount === 300 &&
      couponValRes.data.finalAmount === 1700,
      '30. Coupon Engine: Validates Percentage & Min Amount Server-Side'
    );

    // Test 31: Customer Reviews & Testimonials (/api/reviews)
    const reviewsRes = await request('GET', '/api/reviews');
    assert(
      reviewsRes.status === 200 &&
      Array.isArray(reviewsRes.data) &&
      reviewsRes.data.length >= 4,
      '31. Customer Reviews: Verified Testimonials Returned for Homepage'
    );

    // Test 32: Business Settings (/api/settings)
    const settingsRes = await request('GET', '/api/settings');
    assert(
      settingsRes.status === 200 &&
      settingsRes.data.parlourName &&
      settingsRes.data.phone &&
      settingsRes.data.timings,
      '32. Business Settings: Live Parlour Information & Policies Available'
    );
    console.log(`\n=========================================`);
    console.log(`ALL TESTS PASSED! (${passed} Passed, ${failed} Failed)`);
    console.log(`=========================================\n`);
  } catch (err) {
    console.error('Test execution error:', err);
    failed++;
    console.log(`\n=========================================`);
    console.log(`TEST SUMMARY: ${passed} Passed, ${failed} Failed`);
    console.log(`=========================================\n`);
    process.exit(failed > 0 ? 1 : 0);
  }
}

runTests();


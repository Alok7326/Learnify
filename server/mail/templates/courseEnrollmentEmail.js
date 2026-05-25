exports.courseEnrollmentEmail = (courseName, studentName) => {
  return `
    <h2>Enrollment Confirmed</h2>
    <p>Hello ${studentName},</p>
    <p>You have successfully enrolled in <b>${courseName}</b>.</p>
    <p>Happy learning!</p>
  `;
};

exports.paymentSuccessEmail = (name, amount, orderId, paymentId) => {
  return `
    <h2>Payment Successful</h2>
    <p>Hello ${name},</p>
    <p>We received your payment of INR ${amount}.</p>
    <p><b>Order ID:</b> ${orderId}</p>
    <p><b>Payment ID:</b> ${paymentId}</p>
    <p>Thank you for learning with Learnify.</p>
  `;
};

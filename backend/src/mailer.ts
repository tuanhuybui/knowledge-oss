import nodemailer from 'nodemailer';

const {
  GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET,
  GOOGLE_REFRESH_TOKEN,
  ADMIN_EMAIL,
  GMAIL_APP_PASSWORD
} = process.env;

// Create transporter with increased timeouts and explicit port settings for VPS environments
const createTransporter = () => {
  const commonOptions = {
    connectionTimeout: 30000, // 30 seconds
    greetingTimeout: 15000,
    socketTimeout: 30000,
    // Add pool: true to keep connections open
    pool: true,
    maxConnections: 5,
    maxMessages: 100,
  };

  console.log(`[Mailer] Initializing with Admin Email: ${ADMIN_EMAIL}`);

  // Use explicit host/port instead of 'service: gmail' for more control over STARTTLS/SSL
  // Port 587 (STARTTLS) is often less restricted on VPS than Port 465 (SSL)
  const smtpConfig: any = {
    host: 'smtp.gmail.com',
    port: 587,
    secure: false, // false for 587 (STARTTLS), true for 465 (SSL)
    auth: GMAIL_APP_PASSWORD ? {
      user: ADMIN_EMAIL,
      pass: GMAIL_APP_PASSWORD,
    } : {
      type: 'OAuth2',
      user: ADMIN_EMAIL,
      clientId: GOOGLE_CLIENT_ID,
      clientSecret: GOOGLE_CLIENT_SECRET,
      refreshToken: GOOGLE_REFRESH_TOKEN,
    },
    requireTLS: true,
    tls: { rejectUnauthorized: true },
    ...commonOptions
  };

  if (GMAIL_APP_PASSWORD || (GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET && GOOGLE_REFRESH_TOKEN)) {
    console.log(`[Mailer] Using Gmail SMTP on port ${smtpConfig.port} (${GMAIL_APP_PASSWORD ? 'App Password' : 'OAuth2'})`);
    return nodemailer.createTransport(smtpConfig);
  }
  
  console.warn('[Mailer] ⚠️ Email configuration missing (GMAIL_APP_PASSWORD or OAuth2 tokens).');
  return null;
};

const transporter = createTransporter();

export const sendEmail = async (to: string, subject: string, html: string, retries = 2) => {
  console.log(`[Mailer] Attempting to send email to: ${to} | Subject: ${subject}`);
  
  if (!transporter) {
    console.warn(`[Mailer] ❌ No transporter initialized. Skipping email to ${to}`);
    return;
  }

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      await transporter.sendMail({
        from: `"Knowledge" <${ADMIN_EMAIL}>`,
        to,
        subject,
        html,
      });
      console.log(`[Mailer] ✅ Email sent to ${to} (attempt ${attempt + 1})`);
      return; // Success — exit
    } catch (error: any) {
      const isTimeout = error.code === 'ETIMEDOUT' || error.code === 'ESOCKET' || error.message?.includes('timeout');
      console.error(`[Mailer] ⚠️ Attempt ${attempt + 1} failed:`, error.message || error);
      
      if (isTimeout && attempt < retries) {
        console.warn(`[Mailer] ⏳ Timeout/Socket error, retrying in 2s...`);
        await new Promise(r => setTimeout(r, 2000));
      } else {
        if (attempt === retries) {
          console.error(`[Mailer] ❌ Failed to send email to ${to} after ${attempt + 1} attempts.`);
        }
        // If not a timeout, or no more retries, we break/continue
      }
    }
  }
};

// --- Premium Email Design System ---

const BRAND_COLOR = '#312E81'; // Deep Indigo
const BG_LIGHT = '#FBFBFB';
const SURFACE_LIGHT = '#FFFFFF';
const TEXT_MAIN = 'rgb(74, 55, 40)'; // Ink/Dark Brown
const TEXT_DIM = '#7C6C60'; // Muted brown

const wrapLayout = (title: string, content: string, cta?: { text: string; link: string }) => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body { background-color: ${BG_LIGHT}; margin: 0; padding: 0; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }
    .wrapper { width: 100%; border-collapse: collapse; background-color: ${BG_LIGHT}; padding: 60px 20px; }
    .container { max-width: 560px; margin: 0 auto; background-color: ${SURFACE_LIGHT}; border: 1px solid #F1F1F4; border-radius: 20px; overflow: hidden; box-shadow: 0 10px 40px rgba(49, 46, 129, 0.05); }
    .header { padding: 48px 48px 24px 48px; text-align: left; }
    .brand { color: ${BRAND_COLOR}; font-size: 11px; font-weight: 800; letter-spacing: 2px; text-transform: uppercase; margin-bottom: 24px; display: block; }
    .title { color: ${BRAND_COLOR}; font-size: 28px; font-weight: 800; line-height: 1.2; margin: 0; letter-spacing: -0.02em; }
    .content { padding: 0 48px 48px 48px; color: ${TEXT_MAIN}; font-size: 16px; line-height: 1.8; text-align: left; text-justify: inter-word; }
    .content b { color: ${BRAND_COLOR}; font-weight: 700; }
    .cta-container { padding: 0 48px 48px 48px; }
    .button { background-color: ${BRAND_COLOR}; color: #FFFFFF !important; padding: 18px 36px; border-radius: 12px; text-decoration: none; font-size: 14px; font-weight: 700; display: inline-block; }
    .footer { padding: 32px 48px; text-align: left; color: ${TEXT_DIM}; font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: 1px; border-top: 1px solid #F1F1F4; background-color: #FAFAFB; }
  </style>
</head>
<body>
  <table class="wrapper">
    <tr>
      <td align="center">
        <div class="container">
          <div class="header">
            <span class="brand">Knowledge • Biến Dữ Liệu Thành Chatbot Thông Minh</span>
            <h1 class="title">${title}</h1>
          </div>
          <div class="content">
            ${content}
          </div>
          ${cta ? `
          <div class="cta-container">
            <a href="${cta.link}" class="button">${cta.text}</a>
          </div>
          ` : ''}
          <div class="footer">
            Bản tin hệ thống từ Knowledge
          </div>
        </div>
      </td>
    </tr>
  </table>
</body>
</html>
`;

// --- Email Templates ---

export const getWelcomeTemplate = (name: string = 'Quý khách') => ({
  subject: 'Chào mừng bạn đến với Knowledge',
  html: wrapLayout(
    'Hệ thống đã sẵn sàng',
    `Chào <b>${name}</b>,<br/><br/>
     Hệ thống tri thức <b>Knowledge</b> đã sẵn sàng phục vụ bạn. Chúng tôi vừa kích hoạt <b>14 ngày trải nghiệm Pro</b> hoàn toàn miễn phí trên tài khoản của bạn.<br/><br/>
     Tất cả công cụ phân tích văn bản và tư vấn pháp lý AI hiện đã được mở khóa.`,
    { text: 'BẮT ĐẦU NGAY', link: process.env.APP_URL || 'http://localhost:3000' }
  )
});

export const getAdminPaymentAlertTemplate = (email: string, amount: number, paymentId: string) => {
  const confirmLink = process.env.APP_URL || 'http://localhost:3000';
  return {
    subject: '[ADMIN] YÊU CẦU THANH TOÁN MỚI',
    html: wrapLayout(
      'Yêu cầu nâng cấp gói',
      `Khách hàng <b>${email}</b> vừa gửi yêu cầu nâng cấp gói dịch vụ.<br/><br/>
       Giá trị giao dịch: <b>${amount.toLocaleString('vi-VN')} VNĐ</b><br/>
       Mã giao dịch: <b>${paymentId}</b><br/><br/>
       Vui lòng đối soát giao dịch thực tế và xác nhận bằng công cụ quản trị được bảo vệ.`,
      { text: 'MỞ WORKSPACE', link: confirmLink }
    )
  };
};

export const getPaymentSuccessTemplate = (name: string = 'Quý khách') => ({
  subject: 'Kích hoạt gói dịch vụ thành công - Knowledge',
  html: wrapLayout(
    'Thanh toán thành công',
    `Chào <b>${name}</b>,<br/><br/>
     Knowledge đã nhận được thanh toán của bạn. Tài khoản của bạn đã chính thức được chuyển sang trạng thái <b>PRO ACTIVATED</b>.<br/><br/>
     Mọi giới hạn đã được gỡ bỏ. Cảm ơn bạn đã tin tưởng lựa chọn chúng tôi.`,
    { text: 'TRUY CẬP WORKSPACE', link: process.env.APP_URL || 'http://localhost:3000' }
  )
});

export const getTrialReminderTemplate = (daysLeft: number) => {
  const isExpiring = daysLeft > 0;
  const title = isExpiring ? `CÒN ${daysLeft} NGÀY DÙNG THỬ` : 'TRUY CẬP ĐÃ HẾT HẠN';
  const text = isExpiring 
    ? `Hệ thống ghi nhận gói dùng thử của bạn chỉ còn <b>${daysLeft} ngày</b>. Hãy nâng cấp ngay hôm nay để duy trì luồng làm việc không bị gián đoạn.`
    : `Gói dùng thử của bạn đã kết thúc. Theo chính sách bảo mật, tài khoản sẽ tạm khóa trong 3 tháng tới trừ khi bạn kích hoạt gói Pro.`;

  return {
    subject: `Knowledge • ${title}`,
    html: wrapLayout(
      title,
      text,
      { text: 'NÂNG CẤP GÓI PRO', link: (process.env.APP_URL || 'http://localhost:3000') + '/pricing' }
    )
  };
};

export const getAdminNewUserAlertTemplate = (email: string, fullName: string = 'Người dùng mới') => ({
  subject: '[ADMIN] THÀNH VIÊN MỚI GIA NHẬP',
  html: wrapLayout(
    'Người dùng mới',
    `Hệ thống vừa ghi nhận một lượt đăng ký tài khoản mới:<br/><br/>
     Danh tính: <b>${fullName}</b><br/>
     Email: <b>${email}</b><br/>
     Thời gian hệ thống: <b>${new Date().toLocaleString('vi-VN')}</b>`
  )
});

export const getBuildCompleteTemplate = (projectName: string, name: string = 'Quý khách') => ({
  subject: `Hoàn tất xây dựng hệ thống tri thức - ${projectName}`,
  html: wrapLayout(
    'Hệ thống đã sẵn sàng',
    `Chào <b>${name}</b>,<br/><br/>
     Hệ thống tri thức <b>${projectName}</b> đã được AI xử lý và xây dựng thành công. Mọi tài liệu và mục lục đã được hệ thống hóa, sẵn sàng phục vụ nhu cầu tra cứu.<br/><br/>
     Bạn có thể truy cập ngay vào không gian làm việc để bắt đầu sử dụng chatbot AI với dữ liệu mới nhất.`,
    { text: 'TRUY CẬP WORKSPACE', link: process.env.APP_URL || 'http://localhost:3000' }
  )
});

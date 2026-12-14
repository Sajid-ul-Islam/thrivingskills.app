import { Linking, Platform, Share } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Certificate } from '../../types';

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeCertificateFilename(credentialId: string): string {
  const safeId = String(credentialId || 'verified')
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return `ThrivingSkills-Certificate-${safeId || 'verified'}.pdf`;
}

/**
 * Renders an official A4 landscape HTML certificate strictly adhering to
 * Thriving Skills brand tokens (#102F53 Deep Navy, #E34234 Accent Crimson, #FFFFFF Pure White).
 */
export function buildCertificateHtml(certificate: Certificate): string {
  const studentName = escapeHtml(certificate.studentName || 'Student');
  const courseTitle = escapeHtml(certificate.courseTitle || 'Thriving Skills Course');
  const instructorName = escapeHtml(certificate.instructorName || 'Thriving Skills Instructor');
  const issueDate = escapeHtml(certificate.issueDate || new Date().toLocaleDateString('en-US'));
  const credentialId = escapeHtml(certificate.credentialId || 'VERIFIED');
  const verificationUrl = escapeHtml(certificate.verificationUrl || 'https://thrivingskill.com');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Thriving Skills Certificate - ${credentialId}</title>
  <style>
    @page {
      size: A4 landscape;
      margin: 14mm;
    }
    * {
      box-sizing: border-box;
    }
    body {
      margin: 0;
      padding: 0;
      background-color: #FFFFFF;
      color: #102F53;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    }
    .outer-frame {
      width: 100%;
      border: 6px solid #102F53;
      border-radius: 12px;
      padding: 12px;
      background: #FFFFFF;
    }
    .inner-frame {
      border: 2px dashed #E34234;
      border-radius: 8px;
      padding: 36px 40px;
      text-align: center;
      background: #FFFFFF;
    }
    .brand {
      font-size: 20px;
      font-weight: 900;
      letter-spacing: 3px;
      color: #102F53;
      margin-bottom: 4px;
    }
    .brand-accent {
      color: #E34234;
    }
    .sub-brand {
      font-size: 11px;
      letter-spacing: 2px;
      color: #475569;
      font-weight: 700;
      margin-bottom: 24px;
    }
    .title {
      font-size: 30px;
      font-weight: 800;
      letter-spacing: 2px;
      color: #102F53;
      margin: 0 0 12px 0;
    }
    .lead {
      font-size: 14px;
      color: #475569;
      font-style: italic;
      margin: 8px 0;
    }
    .recipient {
      font-size: 34px;
      font-weight: 800;
      color: #102F53;
      margin: 14px 0 8px 0;
    }
    .divider {
      width: 220px;
      height: 3px;
      background-color: #E34234;
      margin: 0 auto 14px auto;
    }
    .course {
      font-size: 22px;
      font-weight: 700;
      color: #E34234;
      margin: 10px 0 28px 0;
    }
    .footer-grid {
      display: table;
      width: 100%;
      margin-top: 24px;
      padding-top: 18px;
      border-top: 1px solid #E2E8F0;
    }
    .footer-col {
      display: table-cell;
      width: 33.33%;
      vertical-align: bottom;
      text-align: center;
      padding: 0 12px;
    }
    .sig-value {
      font-size: 14px;
      font-weight: 700;
      color: #102F53;
      margin-bottom: 6px;
    }
    .sig-line {
      width: 140px;
      height: 1px;
      background-color: #CBD5E1;
      margin: 0 auto 6px auto;
    }
    .sig-label {
      font-size: 11px;
      color: #64748B;
      text-transform: uppercase;
      letter-spacing: 1px;
    }
    .seal {
      display: inline-block;
      border: 2px solid #E34234;
      background-color: #F5F7FA;
      color: #E34234;
      font-size: 11px;
      font-weight: 900;
      letter-spacing: 1.5px;
      padding: 10px 16px;
      border-radius: 999px;
    }
    .verify-bar {
      margin-top: 24px;
      font-size: 11px;
      color: #475569;
    }
    .verify-bar strong {
      color: #102F53;
    }
  </style>
</head>
<body>
  <div class="outer-frame">
    <div class="inner-frame">
      <div class="brand">THRIVING <span class="brand-accent">SKILLS</span></div>
      <div class="sub-brand">VERIFIED DIGITAL CREDENTIAL • DHAKA, BANGLADESH</div>
      <h1 class="title">CERTIFICATE OF COMPLETION</h1>
      <p class="lead">This is to proudly certify that</p>
      <div class="recipient">${studentName}</div>
      <div class="divider"></div>
      <p class="lead">has successfully completed all required video lessons and assessments for</p>
      <div class="course">${courseTitle}</div>

      <div class="footer-grid">
        <div class="footer-col">
          <div class="sig-value">${instructorName}</div>
          <div class="sig-line"></div>
          <div class="sig-label">Course Instructor</div>
        </div>
        <div class="footer-col">
          <span class="seal">VERIFIED CREDENTIAL</span>
        </div>
        <div class="footer-col">
          <div class="sig-value">${issueDate}</div>
          <div class="sig-line"></div>
          <div class="sig-label">Date Issued</div>
        </div>
      </div>

      <div class="verify-bar">
        <strong>Credential ID:</strong> ${credentialId} &nbsp;&bull;&nbsp;
        <strong>Verify Online:</strong> ${verificationUrl}
      </div>
    </div>
  </div>
</body>
</html>`;
}

export interface CertificateDownloadResult {
  uri?: string;
  filename: string;
  method: 'pdf_share' | 'web_print' | 'verification_url' | 'text_fallback';
}

export class CertificatePdfService {
  /**
   * Generates a real PDF certificate file on native platforms via `expo-print` and
   * opens the system save/download/share sheet via `expo-sharing`.
   */
  static async downloadCertificatePdf(
    certificate: Certificate
  ): Promise<CertificateDownloadResult> {
    const filename = sanitizeCertificateFilename(certificate.credentialId);
    const html = buildCertificateHtml(certificate);

    if (Platform.OS === 'web') {
      if (typeof Print.printAsync === 'function') {
        await Print.printAsync({ html });
        return { filename, method: 'web_print' };
      }
      if (certificate.verificationUrl) {
        await Linking.openURL(certificate.verificationUrl);
        return { filename, method: 'verification_url' };
      }
    }

    const printed = await Print.printToFileAsync({ html });
    if (printed?.uri) {
      const canShare = await Sharing.isAvailableAsync().catch(() => false);
      if (canShare) {
        await Sharing.shareAsync(printed.uri, {
          mimeType: 'application/pdf',
          dialogTitle: filename,
          UTI: 'com.adobe.pdf',
        });
        return { uri: printed.uri, filename, method: 'pdf_share' };
      }
      return { uri: printed.uri, filename, method: 'pdf_share' };
    }

    if (certificate.verificationUrl) {
      await Linking.openURL(certificate.verificationUrl);
      return { filename, method: 'verification_url' };
    }

    await Share.share({
      title: filename,
      message: `Thriving Skills Verified Certificate\nRecipient: ${certificate.studentName}\nCourse: ${certificate.courseTitle}\nCredential ID: ${certificate.credentialId}\nVerify: ${certificate.verificationUrl}`,
    });
    return { filename, method: 'text_fallback' };
  }
}

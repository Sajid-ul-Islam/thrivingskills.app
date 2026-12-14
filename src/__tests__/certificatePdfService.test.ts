import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import {
  buildCertificateHtml,
  CertificatePdfService,
  sanitizeCertificateFilename,
} from '../services/certificates/certificatePdfService';
import { Certificate } from '../types';

jest.mock('expo-print', () => ({
  printToFileAsync: jest.fn(),
  printAsync: jest.fn(),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(),
  shareAsync: jest.fn(),
}));

const sampleCert: Certificate = {
  id: 'cert-101-1',
  courseId: '101',
  courseTitle: 'Executive Communication & Leadership',
  studentName: 'Jane <Student>',
  instructorName: 'Abdullah Al Mahmud',
  issueDate: 'December 14, 2026',
  credentialId: 'TS-2026-ABCDEF123456',
  verificationUrl: 'https://staging.thrivingskill.com/?tsmb_cert=TS-2026-ABCDEF123456',
  serverVerified: true,
};

describe('CertificatePdfService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('generates branded A4 HTML with escaped fields and zero gold/yellow borders', () => {
    const html = buildCertificateHtml(sampleCert);
    expect(html).toContain('Jane &lt;Student&gt;');
    expect(html).toContain('Executive Communication &amp; Leadership');
    expect(html).toContain('TS-2026-ABCDEF123456');
    expect(html).toContain('#102F53');
    expect(html).toContain('#E34234');
    expect(html).not.toContain('#D4AF37');
    expect(html).not.toContain('#FFB606');
  });

  it('sanitizes credential IDs into safe PDF filenames', () => {
    expect(sanitizeCertificateFilename('TS-2026/ABC 123')).toBe(
      'ThrivingSkills-Certificate-TS-2026-ABC-123.pdf'
    );
  });

  it('generates a real PDF file via expo-print and opens native share/download via expo-sharing', async () => {
    (Print.printToFileAsync as jest.Mock).mockResolvedValue({
      uri: 'file:///cache/cert-output.pdf',
    });
    (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(true);
    (Sharing.shareAsync as jest.Mock).mockResolvedValue(undefined);

    const result = await CertificatePdfService.downloadCertificatePdf(sampleCert);

    expect(Print.printToFileAsync).toHaveBeenCalledTimes(1);
    expect(Sharing.shareAsync).toHaveBeenCalledWith('file:///cache/cert-output.pdf', {
      mimeType: 'application/pdf',
      dialogTitle: 'ThrivingSkills-Certificate-TS-2026-ABCDEF123456.pdf',
      UTI: 'com.adobe.pdf',
    });
    expect(result.method).toBe('pdf_share');
    expect(result.uri).toBe('file:///cache/cert-output.pdf');
  });
});

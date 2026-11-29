import { jsPDF } from 'jspdf';
import type { Certificate } from '../types/lms';
import { formatFirestoreDate } from './cn';

export function downloadCertificatePdf(certificate: Certificate, platformName = 'NexaLearn') {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'pt',
    format: 'a4',
  });

  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();

  // Clean editorial paper background
  doc.setFillColor(248, 250, 252);
  doc.rect(0, 0, width, height, 'F');

  // Outer border frame
  doc.setDrawColor(23, 32, 51);
  doc.setLineWidth(2);
  doc.rect(28, 28, width - 56, height - 56);

  // Inner subtle indigo hairline
  doc.setDrawColor(99, 91, 255);
  doc.setLineWidth(0.75);
  doc.rect(38, 38, width - 76, height - 76);

  // Top brand header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(99, 91, 255);
  doc.text(platformName.toUpperCase(), width / 2, 92, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(100, 116, 139);
  doc.text('CERTIFICATE OF COMPLETION', width / 2, 116, { align: 'center' });

  // Divider line
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(1);
  doc.line(width / 2 - 90, 134, width / 2 + 90, 134);

  // Award statement
  doc.setFontSize(12);
  doc.setTextColor(100, 116, 139);
  doc.text('This certifies that', width / 2, 178, { align: 'center' });

  // Student name
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(32);
  doc.setTextColor(23, 32, 51);
  doc.text(certificate.studentName, width / 2, 224, { align: 'center' });

  // Course completion copy
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(13);
  doc.setTextColor(100, 116, 139);
  doc.text('has successfully completed all required readings, exercises, and assessments for', width / 2, 266, {
    align: 'center',
  });

  // Course title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(99, 91, 255);
  const splitCourse = doc.splitTextToSize(certificate.courseName, width - 180);
  doc.text(splitCourse, width / 2, 306, { align: 'center' });

  // Metadata footer blocks
  const footerY = height - 110;
  doc.setDrawColor(226, 232, 240);
  doc.line(80, footerY - 26, width - 80, footerY - 26);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text('ISSUED DATE', 110, footerY);
  doc.text('INSTRUCTOR', width / 2, footerY, { align: 'center' });
  doc.text('VERIFICATION CODE', width - 110, footerY, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(23, 32, 51);
  doc.text(formatFirestoreDate(certificate.issuedAt), 110, footerY + 18);
  doc.text(certificate.instructorName || `${platformName} Faculty`, width / 2, footerY + 18, {
    align: 'center',
  });
  doc.text(certificate.verificationCode, width - 110, footerY + 18, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Certificate ID: ${certificate.id} · Status: ${certificate.status.toUpperCase()}`,
    width / 2,
    height - 54,
    { align: 'center' }
  );

  doc.save(`${certificate.courseName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-certificate.pdf`);
}

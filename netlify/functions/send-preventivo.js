import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { Resend } from 'resend';

const COURSES = {
  regia: {
    name: 'Regia',
    price: 1500,
    summary: 'Percorso dedicato alla regia cinematografica e alla costruzione dello sguardo autoriale.'
  },
  operatore: {
    name: 'Operatore + Direzione della fotografia',
    price: 1200,
    summary: 'Tecniche di ripresa, macchina da presa, inquadrature, luce e gestione dell\'immagine.'
  },
  montaggio: {
    name: 'Montaggio',
    price: 1000,
    summary: 'Teoria e pratica del montaggio audiovisivo, ritmo, raccordi e costruzione narrativa.'
  },
  sceneggiatura: {
    name: 'Sceneggiatura',
    price: 1000,
    summary: 'Dall\'idea alla struttura, con attenzione a soggetto, conflitto, personaggi e dialoghi.'
  },
  fonico: {
    name: 'Fonico',
    price: 1000,
    summary: 'Presa diretta, gestione del suono sul set e fondamenti tecnici dell\'audio per il cinema.'
  },
  colonna_sonora: {
    name: 'Colonna sonora',
    price: 1000,
    summary: 'Rapporto tra musica e immagine, funzioni drammaturgiche della colonna sonora e ascolto guidato.'
  }
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8'
    }
  });
}

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatEuro(value) {
  return new Intl.NumberFormat('it-IT', {
    style: 'currency',
    currency: 'EUR'
  }).format(value);
}

function normalizePayload(payload) {
  return {
    nome: String(payload?.nome || '').trim(),
    email: String(payload?.email || '').trim().toLowerCase(),
    telefono: String(payload?.telefono || '').trim(),
    preferenza: String(payload?.preferenza || '').trim(),
    messaggio: String(payload?.messaggio || '').trim(),
    website: String(payload?.website || '').trim(),
    privacy: Boolean(payload?.privacy),
    corsi: Array.isArray(payload?.corsi) ? payload.corsi.map(String) : []
  };
}

function buildSelectedCourses(courseKeys) {
  return courseKeys.filter((key) => COURSES[key]).map((key) => ({
    key,
    ...COURSES[key]
  }));
}

function wrapText(text, maxLength = 88) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let currentLine = '';

  words.forEach((word) => {
    const nextLine = currentLine ? `${currentLine} ${word}` : word;

    if (nextLine.length > maxLength) {
      if (currentLine) {
        lines.push(currentLine);
      }
      currentLine = word;
    } else {
      currentLine = nextLine;
    }
  });

  if (currentLine) {
    lines.push(currentLine);
  }

  return lines;
}

async function createPdf({ nome, email, telefono, preferenza, messaggio, selectedCourses, totalPrice }) {
  const pdfDoc = await PDFDocument.create();
  let page = pdfDoc.addPage([595.28, 841.89]);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const marginX = 50;
  let y = 790;

  page.drawText('SDAC - Richiesta informazioni e preventivo', {
    x: marginX,
    y,
    size: 20,
    font: fontBold,
    color: rgb(0.1, 0.1, 0.1)
  });

  y -= 24;
  page.drawText(`Data richiesta: ${new Date().toLocaleString('it-IT')}`, {
    x: marginX,
    y,
    size: 10,
    font: fontRegular,
    color: rgb(0.35, 0.35, 0.35)
  });

  y -= 34;
  page.drawText('Dati del richiedente', {
    x: marginX,
    y,
    size: 13,
    font: fontBold
  });

  y -= 18;
  const requesterLines = [
    `Nome e cognome: ${nome}`,
    `Email: ${email}`,
    `Telefono: ${telefono || 'Non indicato'}`,
    `Preferenza di contatto: ${preferenza || 'Non indicata'}`
  ];

  requesterLines.forEach((line) => {
    page.drawText(line, {
      x: marginX,
      y,
      size: 11,
      font: fontRegular
    });
    y -= 16;
  });

  y -= 10;
  page.drawText('Corsi selezionati', {
    x: marginX,
    y,
    size: 13,
    font: fontBold
  });

  y -= 20;

  selectedCourses.forEach((course) => {
    if (y < 140) {
      page = pdfDoc.addPage([595.28, 841.89]);
      y = 790;
    }

    page.drawText(`- ${course.name} - ${formatEuro(course.price)}`, {
      x: marginX,
      y,
      size: 11,
      font: fontBold
    });
    y -= 16;

    wrapText(course.summary, 84).forEach((line) => {
      page.drawText(line, {
        x: marginX + 12,
        y,
        size: 10.5,
        font: fontRegular,
        color: rgb(0.25, 0.25, 0.25)
      });
      y -= 14;
    });

    y -= 10;
  });

  page.drawLine({
    start: { x: marginX, y },
    end: { x: 545, y },
    thickness: 1,
    color: rgb(0.82, 0.82, 0.82)
  });

  y -= 24;
  page.drawText(`Totale corsi selezionati: ${formatEuro(totalPrice)}`, {
    x: marginX,
    y,
    size: 13,
    font: fontBold
  });

  y -= 28;
  page.drawText('Messaggio del richiedente', {
    x: marginX,
    y,
    size: 13,
    font: fontBold
  });

  y -= 18;
  const messageLines = wrapText(messaggio || 'Nessun messaggio aggiuntivo.', 88);
  messageLines.forEach((line) => {
    page.drawText(line, {
      x: marginX,
      y,
      size: 10.5,
      font: fontRegular
    });
    y -= 14;
  });

  y -= 20;
  const noteLines = wrapText(
    'Nota: questo riepilogo ha valore informativo. Eventuali promozioni, agevolazioni o aggiornamenti economici possono essere comunicati successivamente dalla segreteria SDAC.',
    88
  );

  noteLines.forEach((line) => {
    page.drawText(line, {
      x: marginX,
      y,
      size: 9.5,
      font: fontRegular,
      color: rgb(0.35, 0.35, 0.35)
    });
    y -= 12;
  });

  return pdfDoc.save();
}

function buildUserEmailHtml({ nome, selectedCourses, totalPrice }) {
  const items = selectedCourses
    .map(
      (course) => `<li><strong>${escapeHtml(course.name)}</strong> - ${escapeHtml(formatEuro(course.price))}</li>`
    )
    .join('');

  return `
    <div style="font-family: Arial, sans-serif; color: #1f1f1f; line-height: 1.6;">
      <h2 style="margin-bottom: 12px;">Richiesta ricevuta</h2>
      <p>Ciao ${escapeHtml(nome)},</p>
      <p>
        abbiamo ricevuto la tua richiesta di informazioni sui corsi SDAC.
        In allegato trovi il PDF con il riepilogo dei corsi selezionati.
      </p>
      <p><strong>Corsi richiesti:</strong></p>
      <ul>${items}</ul>
      <p><strong>Totale indicativo:</strong> ${escapeHtml(formatEuro(totalPrice))}</p>
      <p>
        Per ulteriori chiarimenti puoi rispondere a questa email oppure contattare la segreteria.
      </p>
      <p>SDAC - Scuola D'Arte Cinematografica</p>
    </div>
  `;
}

function buildSchoolEmailHtml({ nome, email, telefono, preferenza, messaggio, selectedCourses, totalPrice }) {
  const items = selectedCourses
    .map(
      (course) => `<li><strong>${escapeHtml(course.name)}</strong> - ${escapeHtml(formatEuro(course.price))}</li>`
    )
    .join('');

  return `
    <div style="font-family: Arial, sans-serif; color: #1f1f1f; line-height: 1.6;">
      <h2 style="margin-bottom: 12px;">Nuova richiesta dal form SDAC</h2>
      <p><strong>Nome:</strong> ${escapeHtml(nome)}</p>
      <p><strong>Email:</strong> ${escapeHtml(email)}</p>
      <p><strong>Telefono:</strong> ${escapeHtml(telefono || 'Non indicato')}</p>
      <p><strong>Preferenza di contatto:</strong> ${escapeHtml(preferenza || 'Non indicata')}</p>
      <p><strong>Corsi selezionati:</strong></p>
      <ul>${items}</ul>
      <p><strong>Totale indicativo:</strong> ${escapeHtml(formatEuro(totalPrice))}</p>
      <p><strong>Messaggio:</strong><br />${escapeHtml(messaggio || 'Nessun messaggio aggiuntivo.').replace(/\n/g, '<br />')}</p>
    </div>
  `;
}

function buildSuccessMessage(emailSentCount) {
  if (emailSentCount === 2) {
    return 'Richiesta inviata correttamente. Il PDF viene scaricato sul dispositivo ed e stato inviato anche via email.';
  }

  if (emailSentCount === 1) {
    return 'Richiesta completata. Il PDF viene scaricato sul dispositivo e una delle email e stata inviata correttamente.';
  }

  return 'Richiesta registrata. Il PDF viene scaricato sul dispositivo; l invio email non e ancora disponibile o non e andato a buon fine.';
}

export default async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        Allow: 'POST, OPTIONS'
      }
    });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ message: 'Metodo non consentito.' }, 405);
  }

  let payload;

  try {
    payload = normalizePayload(await req.json());
  } catch {
    return jsonResponse({ message: 'Dati non validi.' }, 400);
  }

  if (payload.website) {
    return jsonResponse({ message: 'Richiesta ricevuta.' }, 200);
  }

  if (!payload.nome || !payload.email || !payload.privacy) {
    return jsonResponse({ message: 'Compila i campi obbligatori.' }, 400);
  }

  if (!EMAIL_REGEX.test(payload.email)) {
    return jsonResponse({ message: 'Inserisci un indirizzo email valido.' }, 400);
  }

  const selectedCourses = buildSelectedCourses(payload.corsi);

  if (selectedCourses.length === 0) {
    return jsonResponse({ message: 'Seleziona almeno un corso.' }, 400);
  }

  const totalPrice = selectedCourses.reduce((sum, course) => sum + course.price, 0);

  try {
    const pdfBytes = await createPdf({
      nome: payload.nome,
      email: payload.email,
      telefono: payload.telefono,
      preferenza: payload.preferenza,
      messaggio: payload.messaggio,
      selectedCourses,
      totalPrice
    });

    const safeName = payload.nome.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'utente';
    const pdfFilename = `sdac-richiesta-${safeName}.pdf`;
    const pdfBase64 = Buffer.from(pdfBytes).toString('base64');
    const attachment = {
      filename: pdfFilename,
      content: pdfBase64
    };

    const resendApiKey = process.env.RESEND_API_KEY;
    const fromEmail = process.env.FROM_EMAIL;
    const schoolEmail = process.env.SDAC_TO_EMAIL;

    let emailSentCount = 0;
    const warnings = [];

    if (resendApiKey && fromEmail && schoolEmail) {
      const resend = new Resend(resendApiKey);

      const userEmailResult = await resend.emails.send({
        from: fromEmail,
        to: [payload.email],
        subject: 'SDAC - Riepilogo della tua richiesta',
        html: buildUserEmailHtml({
          nome: payload.nome,
          selectedCourses,
          totalPrice
        }),
        attachments: [attachment],
        replyTo: [schoolEmail]
      });

      if (userEmailResult.error) {
        warnings.push(userEmailResult.error.message || 'Errore durante l invio all utente.');
      } else {
        emailSentCount += 1;
      }

      const schoolEmailResult = await resend.emails.send({
        from: fromEmail,
        to: [schoolEmail],
        subject: `Nuova richiesta SDAC da ${payload.nome}`,
        html: buildSchoolEmailHtml({
          nome: payload.nome,
          email: payload.email,
          telefono: payload.telefono,
          preferenza: payload.preferenza,
          messaggio: payload.messaggio,
          selectedCourses,
          totalPrice
        }),
        attachments: [attachment],
        replyTo: [payload.email]
      });

      if (schoolEmailResult.error) {
        warnings.push(schoolEmailResult.error.message || 'Errore durante l invio alla scuola.');
      } else {
        emailSentCount += 1;
      }
    } else {
      warnings.push('Configurazione email incompleta su Netlify.');
    }

    return jsonResponse({
      message: buildSuccessMessage(emailSentCount),
      pdfBase64,
      pdfFilename,
      emailSentCount,
      warnings
    });
  } catch (error) {
    return jsonResponse(
      {
        message:
          error instanceof Error
            ? error.message
            : 'Invio non riuscito. Riprova tra poco o contatta la scuola direttamente.'
      },
      500
    );
  }
};

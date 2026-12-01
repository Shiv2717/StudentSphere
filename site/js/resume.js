let currentTemplate = 'template1';

function selectTemplate(templateId) {
  document.querySelectorAll('#resume-preview > div').forEach(div => div.classList.add('hidden'));
  document.getElementById(templateId).classList.remove('hidden');
  currentTemplate = templateId;
  updateResume();
}

function updatePhoto() {
  const file = document.getElementById('photo').files[0];
  if (file) {
    const reader = new FileReader();
    reader.onload = function(e) {
      document.querySelectorAll('.profile-img').forEach(img => {
        img.src = e.target.result;
        img.classList.remove('hidden');
      });
      updateResume();
    };
    reader.readAsDataURL(file);
  }
}

function updateResume() {
  const template = document.getElementById(currentTemplate);
  const suffix = ['', '-min', '-cre', '-grid', '-info', '-acad', '-bold'][Number(currentTemplate.slice(8)) - 1];
  const fields = ['name','email','education','experience','projects','certifications','extracurriculars','gpa','skills'];
  for (const key of fields) {
    const target = document.getElementById('resume-' + key + suffix);
    let value = document.getElementById(key === 'skills' ? 'skills-input' : key).value.trim();
    if (key === 'projects') {
      value = [...document.querySelectorAll('[data-project-copy]')].map(field => field.value.trim()).concat(value).filter(Boolean).join('\n\n');
    }
    if (key === 'gpa' && value) value = 'GPA: ' + value;
    target.textContent = value;
  }
  const accent = document.getElementById('color').value;
  template.querySelectorAll('h2, .border-t-2, .border-l-4, .border-b-4, #resume-header').forEach(el => el.style.borderColor = accent);
  const gpa = parseFloat(document.getElementById('gpa').value) || 0;
  document.getElementById('progress-gpa-info').style.width = Math.min(100,Math.max(0,gpa * 10)) + '%';
}

function loadExportScript(src) {
  return new Promise((resolve,reject) => {
    const script = document.createElement('script');
    script.onload = resolve;
    script.onerror = reject;
    script.src = src;
    document.head.append(script);
  });
}

async function downloadPDF(button) {
  const status = document.getElementById('export-status');
  button.disabled = true;
  status.textContent = 'Preparing PDF…';
  try {
    const loading = [];
    if (!window.jspdf) loading.push(loadExportScript('assets/pdf-export/jspdf.js'));
    if (!window.html2canvas) loading.push(loadExportScript('assets/pdf-export/html2canvas.js'));
    await Promise.all(loading);
    await exportResume();
    status.textContent = 'PDF ready.';
  } catch {
    status.textContent = 'Could not export the PDF. Try again.';
  } finally { button.disabled = false; }
}

async function exportResume() {
  const { jsPDF } = window.jspdf;
  const resume = document.getElementById('resume-preview');
  const canvas = await html2canvas(resume, {
    scale: 3,
    useCORS: true,
    backgroundColor: '#ffffff'
  });
  const imgData = canvas.toDataURL('image/png');
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'in',
    format: [8.5, 11]
  });
  const imgProps = pdf.getImageProperties(imgData);
  const pdfWidth = pdf.internal.pageSize.getWidth();
  const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
  pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
  const pageHeight = pdf.internal.pageSize.getHeight();
  for (let offset = pageHeight; offset < pdfHeight - 0.01; offset += pageHeight) {
    pdf.addPage();
    pdf.addImage(imgData, 'PNG', 0, -offset, pdfWidth, pdfHeight);
  }
  pdf.save('resume.pdf');
}

selectTemplate('template1');

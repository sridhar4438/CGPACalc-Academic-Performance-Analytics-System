/**
 * Student CGPA Calculator — app.js
 * Features: Multi-semester SGPA+CGPA, Student Profile, GPA Trend Chart,
 *           Class Prediction, PDF Export, Local Storage, Dark Mode
 */

'use strict';

// ─── Grade Map ────────────────────────────────────────────────────────────────
const GRADE_POINTS = { 'O': 10, 'A+': 9, 'A': 8, 'B+': 7, 'B': 6, 'P': 5, 'F': 0 };

// ─── State ────────────────────────────────────────────────────────────────────
let semesters       = [];
let semesterCounter = 0;
let subjectCounter  = 0;
let isDarkMode      = true;
let profile         = { name: '', roll: '', branch: '', year: '' };
let gpaChart        = null;

// ─── DOM References ───────────────────────────────────────────────────────────
const semestersContainer = document.getElementById('semesters-container');
const btnAddSemester     = document.getElementById('btn-add-semester');
const btnReset           = document.getElementById('btn-reset');
const btnDarkToggle      = document.getElementById('btn-dark-toggle');
const btnExportPDF       = document.getElementById('btn-export-pdf');
const iconMoon           = document.getElementById('icon-moon');
const iconSun            = document.getElementById('icon-sun');
const gradeRefToggle     = document.getElementById('grade-ref-toggle');
const gradeRefSection    = document.getElementById('grade-reference');
const toastContainer     = document.getElementById('toast-container');

// Result displays
const resultCgpa         = document.getElementById('result-cgpa');
const resultCgpaSub      = document.getElementById('result-cgpa-sub');
const resultCredits      = document.getElementById('result-credits');
const resultGradePoints  = document.getElementById('result-grade-points');
const meterFill          = document.getElementById('meter-fill');
const meterThumb         = document.getElementById('meter-thumb');
const meterRemark        = document.getElementById('meter-remark');
const meterTrack         = document.querySelector('.meter-track');
const remarkBadge        = document.getElementById('remark-badge');
const remarkIcon         = document.getElementById('remark-icon');
const remarkText         = document.getElementById('remark-text');

// Stats bar
const statSemesters      = document.getElementById('stat-semesters');
const statSubjects       = document.getElementById('stat-subjects');
const statCredits        = document.getElementById('stat-credits');
const statCgpa           = document.getElementById('stat-cgpa');

// Templates
const semesterTemplate   = document.getElementById('semester-template');
const subjectRowTemplate = document.getElementById('subject-row-template');

// ─── Bootstrap (called at end of file after all functions are defined) ──────

function init() {
  loadFromStorage();
  try {
    if (semesters.length === 0) {
      addSemester();
    } else {
      renderAllSemesters();
      updateResults();
    }
  } catch (err) {
    console.warn('Data restore failed, starting fresh:', err);
    semesters = []; semesterCounter = 0; subjectCounter = 0;
    semestersContainer.innerHTML = '';
    clearStorage();
    addSemester();
  }
  bindStaticEvents();
  bindProfileEvents();
  applyProfileToForm();
}

// ─── Static Events ────────────────────────────────────────────────────────────
function bindStaticEvents() {
  btnAddSemester.addEventListener('click', () => addSemester());
  btnReset.addEventListener('click', confirmReset);
  btnDarkToggle.addEventListener('click', toggleDarkMode);
  if (btnExportPDF) btnExportPDF.addEventListener('click', exportPDF);

  gradeRefToggle.addEventListener('click', toggleGradeRef);
  gradeRefToggle.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleGradeRef(); }
  });

  document.addEventListener('focusout', handleBlurValidation, true);
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') addSemester();
  });
}

// ─── Dark Mode ────────────────────────────────────────────────────────────────
function applyDarkMode() {
  const stored = localStorage.getItem('cgpa_dark');
  if (stored === '0') {
    isDarkMode = false;
    document.body.classList.add('light-mode');
    iconMoon.style.display = 'none';
    iconSun.style.display  = '';
  }
}

function toggleDarkMode() {
  isDarkMode = !isDarkMode;
  document.body.classList.toggle('light-mode', !isDarkMode);
  iconMoon.style.display = isDarkMode ? '' : 'none';
  iconSun.style.display  = isDarkMode ? 'none' : '';
  localStorage.setItem('cgpa_dark', isDarkMode ? '1' : '0');
  if (gpaChart) refreshChartTheme();
}

function refreshChartTheme() {
  if (!gpaChart) return;
  const tc = isDarkMode ? 'hsl(220,10%,65%)' : 'hsl(228,12%,40%)';
  const gc = isDarkMode ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
  const bc = isDarkMode ? 'hsl(228,15%,22%)' : 'hsl(220,15%,82%)';
  const o  = gpaChart.options;
  o.plugins.legend.labels.color    = tc;
  o.plugins.tooltip.titleColor     = isDarkMode ? 'hsl(220,15%,96%)' : 'hsl(228,20%,12%)';
  o.plugins.tooltip.bodyColor      = tc;
  o.plugins.tooltip.backgroundColor = isDarkMode ? 'hsl(228,18%,14%)' : '#fff';
  o.plugins.tooltip.borderColor    = bc;
  o.scales.x.grid.color  = gc; o.scales.x.ticks.color = tc; o.scales.x.border.color = bc;
  o.scales.y.grid.color  = gc; o.scales.y.ticks.color = tc; o.scales.y.border.color = bc;
  gpaChart.update();
}

// ─── Grade Reference Toggle ───────────────────────────────────────────────────
function toggleGradeRef() {
  const open = gradeRefSection.classList.toggle('open');
  gradeRefToggle.setAttribute('aria-expanded', open);
}

// ─── Student Profile ──────────────────────────────────────────────────────────
function bindProfileEvents() {
  [
    { id: 'profile-name',   key: 'name'   },
    { id: 'profile-roll',   key: 'roll'   },
    { id: 'profile-branch', key: 'branch' },
    { id: 'profile-year',   key: 'year'   },
  ].forEach(({ id, key }) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', () => { profile[key] = el.value; saveToStorage(); });
  });

  const toggleBtn  = document.getElementById('profile-toggle-btn');
  const profileCard = document.getElementById('profile-card');
  if (toggleBtn && profileCard) {
    toggleBtn.addEventListener('click', () => {
      const collapsed = profileCard.classList.toggle('collapsed');
      toggleBtn.setAttribute('aria-expanded', String(!collapsed));
    });
    toggleBtn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleBtn.click(); }
    });
  }
}

function applyProfileToForm() {
  const s = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
  s('profile-name',   profile.name);
  s('profile-roll',   profile.roll);
  s('profile-branch', profile.branch);
  s('profile-year',   profile.year);
}

// ─── GPA Trend Chart ──────────────────────────────────────────────────────────
function initChart() {
  const canvas = document.getElementById('gpa-chart');
  if (!canvas || !window.Chart) return;

  const tc = isDarkMode ? 'hsl(220,10%,65%)' : 'hsl(228,12%,40%)';
  const gc = isDarkMode ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
  const bc = isDarkMode ? 'hsl(228,15%,22%)' : 'hsl(220,15%,82%)';
  const ttBg = isDarkMode ? 'hsl(228,18%,14%)' : '#fff';
  const ttTc = isDarkMode ? 'hsl(220,15%,96%)' : 'hsl(228,20%,12%)';
  const ptBorder = isDarkMode ? '#1a1b2e' : '#fff';

  gpaChart = new Chart(canvas, {
    type: 'line',
    data: {
      labels: [],
      datasets: [
        {
          label: 'SGPA',
          data: [],
          borderColor: 'hsl(245,80%,72%)',
          backgroundColor: (ctx) => {
            const g = ctx.chart.ctx.createLinearGradient(0, 0, 0, ctx.chart.height);
            g.addColorStop(0, 'rgba(99,102,241,0.32)');
            g.addColorStop(1, 'rgba(99,102,241,0.01)');
            return g;
          },
          borderWidth: 3, pointBackgroundColor: 'hsl(245,80%,72%)',
          pointBorderColor: ptBorder, pointBorderWidth: 2.5,
          pointRadius: 6, pointHoverRadius: 9, fill: true, tension: 0.4
        },
        {
          label: 'Running CGPA',
          data: [],
          borderColor: 'hsl(38,90%,62%)',
          backgroundColor: 'transparent',
          borderWidth: 2.5, borderDash: [6, 4],
          pointBackgroundColor: 'hsl(38,90%,62%)',
          pointBorderColor: ptBorder, pointBorderWidth: 2.5,
          pointRadius: 5, pointHoverRadius: 8, fill: false, tension: 0.4
        }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      animation: { duration: 650, easing: 'easeInOutQuart' },
      plugins: {
        legend: {
          display: true, position: 'top', align: 'end',
          labels: { color: tc, font: { family: "'Plus Jakarta Sans', sans-serif", size: 11.5, weight: '600' }, usePointStyle: true, pointStyleWidth: 10, padding: 18 }
        },
        tooltip: {
          backgroundColor: ttBg, borderColor: bc, borderWidth: 1,
          titleColor: ttTc, bodyColor: tc,
          titleFont: { family: "'Plus Jakarta Sans', sans-serif", weight: '700', size: 12 },
          bodyFont: { family: "'Plus Jakarta Sans', sans-serif", size: 11.5 },
          padding: 14, cornerRadius: 10,
          callbacks: { label: (c) => `  ${c.dataset.label}: ${Number(c.parsed.y).toFixed(2)}` }
        }
      },
      scales: {
        x: {
          grid: { color: gc },
          ticks: { color: tc, font: { family: "'Plus Jakarta Sans', sans-serif", size: 11, weight: '600' } },
          border: { color: bc }
        },
        y: {
          min: 0, max: 10,
          grid: { color: gc },
          ticks: { color: tc, font: { family: "'Plus Jakarta Sans', sans-serif", size: 11 }, stepSize: 2, callback: (v) => v.toFixed(0) },
          border: { color: bc }
        }
      },
      interaction: { mode: 'index', intersect: false }
    }
  });
}

function updateChart() {
  const wrap  = document.getElementById('chart-wrap');
  const empty = document.getElementById('chart-empty');
  if (!wrap || !empty) return;

  const data = [];
  let rc = 0, rp = 0;

  for (const sem of semesters) {
    const r = calcSGPA(sem);
    if (r) {
      rc += r.credits; rp += r.points;
      data.push({
        label: (sem.name || `Sem ${sem.id}`).replace(/^semester\s*/i, 'Sem '),
        sgpa: r.sgpa,
        cgpa: rp / rc
      });
    }
  }

  if (data.length < 2) {
    wrap.classList.add('hidden');
    empty.classList.add('visible');
    return;
  }

  wrap.classList.remove('hidden');
  empty.classList.remove('visible');

  if (!gpaChart) initChart();
  if (!gpaChart) return;

  gpaChart.data.labels            = data.map(d => d.label);
  gpaChart.data.datasets[0].data  = data.map(d => parseFloat(d.sgpa.toFixed(2)));
  gpaChart.data.datasets[1].data  = data.map(d => parseFloat(d.cgpa.toFixed(2)));
  gpaChart.update();
}

// ─── Class Prediction ─────────────────────────────────────────────────────────
const PREDICTIONS = [
  { id: 'pred-pass',        min: 5.0 },
  { id: 'pred-second',      min: 6.0 },
  { id: 'pred-first',       min: 7.5 },
  { id: 'pred-distinction', min: 8.5 },
  { id: 'pred-honors',      min: 9.0 },
];

function updateClassPrediction(cgpa) {
  PREDICTIONS.forEach(({ id, min }) => {
    const item   = document.getElementById(id);
    const status = document.getElementById(`${id}-status`);
    if (!item || !status) return;

    if (cgpa === null) {
      status.textContent = '—';
      status.className   = 'pred-status';
      item.classList.remove('achieved-row');
      return;
    }

    const ok = cgpa >= min;
    status.textContent = ok ? '✓ Eligible' : '✗ Not Yet';
    status.className   = `pred-status ${ok ? 'achieved' : 'not-achieved'}`;
    item.classList.toggle('achieved-row', ok);
  });
}

function getClassLabel(cgpa) {
  if (cgpa >= 9.0) return 'First Class with Distinction + Honors';
  if (cgpa >= 8.5) return 'First Class with Distinction';
  if (cgpa >= 7.5) return 'First Class';
  if (cgpa >= 6.0) return 'Second Class';
  if (cgpa >= 5.0) return 'Pass Class';
  return 'Needs Improvement';
}

// ─── PDF Export ───────────────────────────────────────────────────────────────
async function exportPDF() {
  if (!window.jspdf) {
    showToast('PDF library not loaded. Check internet connection.', 'error');
    return;
  }

  const btn = document.getElementById('btn-export-pdf');
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Generating PDF…'; }

  try {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const W = doc.internal.pageSize.getWidth();
    const M = 15;
    let y = M;

    const hr = (yy) => { doc.setDrawColor(210, 210, 225); doc.setLineWidth(0.25); doc.line(M, yy, W - M, yy); };
    const heading = (txt, yy) => {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(11.5); doc.setTextColor(40, 40, 72);
      doc.text(txt, M, yy); hr(yy + 4);
      return yy + 9;
    };

    // ─── Header Banner ───
    doc.setFillColor(99, 102, 241);
    doc.rect(0, 0, W, 36, 'F');
    doc.setFillColor(139, 92, 246);
    doc.rect(W - 55, 0, 55, 36, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.text('CGPA Report', M, 15.5);
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'normal');
    doc.text('Student Academic Performance Tracker', M, 25);
    const dateStr = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    doc.text(dateStr, W - M, 20, { align: 'right' });
    y = 46;

    // ─── Student Profile ───
    y = heading('Student Information', y);
    doc.autoTable({
      startY: y,
      body: [
        ['Full Name',           profile.name   || '—'],
        ['Roll Number',         profile.roll   || '—'],
        ['Branch / Department', profile.branch || '—'],
        ['Graduation Year',     profile.year   ? String(profile.year) : '—'],
      ],
      theme: 'plain',
      styles: { fontSize: 10, cellPadding: { top: 2.5, bottom: 2.5, left: 2, right: 2 }, textColor: [40, 40, 72] },
      columnStyles: { 0: { fontStyle: 'bold', cellWidth: 58, textColor: [110, 110, 150] } },
      margin: { left: M, right: M }
    });
    y = doc.lastAutoTable.finalY + 10;

    // ─── Semester Summary Table ───
    y = heading('Semester-wise Summary', y);
    const semRows = [];
    let rc2 = 0, rp2 = 0;
    for (const sem of semesters) {
      const r = calcSGPA(sem);
      if (r) {
        rc2 += r.credits; rp2 += r.points;
        semRows.push([sem.name || `Semester ${sem.id}`, sem.subjects.length, r.credits, r.points.toFixed(0), r.sgpa.toFixed(2), (rp2 / rc2).toFixed(2)]);
      }
    }

    if (semRows.length > 0) {
      doc.autoTable({
        startY: y,
        head: [['Semester', 'Subjects', 'Credits', 'Grade Pts', 'SGPA', 'Running CGPA']],
        body: semRows,
        theme: 'grid',
        headStyles: { fillColor: [99, 102, 241], textColor: 255, fontStyle: 'bold', fontSize: 9.5, halign: 'center' },
        bodyStyles: { fontSize: 9.5, textColor: [40, 40, 72], halign: 'center' },
        columnStyles: { 0: { halign: 'left', fontStyle: 'bold' } },
        alternateRowStyles: { fillColor: [248, 248, 255] },
        margin: { left: M, right: M }
      });
      y = doc.lastAutoTable.finalY + 10;
    }

    // ─── Subject Details per Semester ───
    for (const sem of semesters) {
      if (y > 225) { doc.addPage(); y = 20; }
      const r = calcSGPA(sem);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(40, 40, 72);
      doc.text(sem.name || `Semester ${sem.id}`, M, y);
      if (r) {
        doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(130, 130, 160);
        doc.text(`SGPA: ${r.sgpa.toFixed(2)}  |  Credits: ${r.credits}  |  Pts: ${r.points}`, W - M, y, { align: 'right' });
      }
      y += 5;

      const subjRows = sem.subjects.map((s, i) => {
        const pts   = (s.credits !== '' && s.grade && s.grade in GRADE_POINTS) ? GRADE_POINTS[s.grade] : null;
        const total = (pts !== null && s.credits !== '') ? pts * s.credits : null;
        return [i + 1, s.name || '(Unnamed)', s.credits !== '' ? s.credits : '—', s.grade || '—', pts !== null ? pts : '—', total !== null ? total : '—'];
      });

      doc.autoTable({
        startY: y,
        head: [['#', 'Subject Name', 'Credits', 'Grade', 'Pts', 'Total']],
        body: subjRows,
        theme: 'striped',
        headStyles: { fillColor: [139, 92, 246], textColor: 255, fontSize: 9, fontStyle: 'bold', halign: 'center' },
        bodyStyles: { fontSize: 9, textColor: [40, 40, 72], halign: 'center' },
        columnStyles: { 0: { cellWidth: 8 }, 1: { halign: 'left', cellWidth: 'auto' }, 2: { cellWidth: 17 }, 3: { cellWidth: 15 }, 4: { cellWidth: 12 }, 5: { cellWidth: 16 } },
        alternateRowStyles: { fillColor: [250, 248, 255] },
        margin: { left: M, right: M }
      });
      y = doc.lastAutoTable.finalY + 10;
    }

    // ─── Overall Result ───
    const overall = calcCGPA();
    if (overall) {
      if (y > 215) { doc.addPage(); y = 20; }
      y = heading('Overall Academic Result', y);
      const cgpa = overall.cgpa;
      doc.autoTable({
        startY: y,
        body: [
          ['CGPA',                 cgpa.toFixed(2)],
          ['Total Credits',        String(overall.credits)],
          ['Total Grade Points',   overall.points.toFixed(0)],
          ['Classification',       getClassLabel(cgpa)],
          ['Distinction',          cgpa >= 8.5 ? '✓ Yes' : '✗ No'],
          ['Eligible for Honors',  cgpa >= 9.0 ? '✓ Yes' : '✗ No'],
        ],
        theme: 'plain',
        styles: { fontSize: 10.5, cellPadding: 3.5, textColor: [40, 40, 72] },
        columnStyles: { 0: { fontStyle: 'bold', cellWidth: 58, textColor: [100, 100, 150] }, 1: { fontStyle: 'bold' } },
        margin: { left: M, right: M }
      });
    }

    // ─── Footer on every page ───
    const pages = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(175, 175, 195);
      const ph = doc.internal.pageSize.getHeight();
      doc.text('Generated by Student CGPA Calculator', M, ph - 10);
      doc.text(`Page ${i} of ${pages}`, W - M, ph - 10, { align: 'right' });
    }

    // ─── Save ───
    const fname = profile.name
      ? `${profile.name.replace(/\s+/g, '_')}_CGPA_Report.pdf`
      : `CGPA_Report_${new Date().toISOString().slice(0, 10)}.pdf`;
    doc.save(fname);
    showToast('PDF report downloaded successfully! 🎉', 'success');

  } catch (err) {
    console.error('PDF export failed:', err);
    showToast('PDF generation failed. Try again.', 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/></svg> Export PDF Report`;
    }
  }
}

// ─── Semester Management ──────────────────────────────────────────────────────
function addSemester() {
  const id  = ++semesterCounter;
  const sem = { id, name: `Semester ${id}`, subjects: [] };
  semesters.push(sem);
  renderSemester(sem);
  addSubject(id);
  updateResults();
  saveToStorage();
  showToast(`Semester ${id} added`, 'success');
  setTimeout(() => {
    semestersContainer.querySelector(`[data-semester-id="${id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, 100);
}

function renderSemester(sem) {
  const clone = semesterTemplate.content.cloneNode(true);
  const card  = clone.querySelector('.semester-card');
  card.dataset.semesterId = sem.id;
  card.querySelector('.semester-num-badge').textContent = `S${sem.id}`;

  const nameInput = card.querySelector('.semester-name-input');
  nameInput.value = sem.name;
  nameInput.addEventListener('input', () => { sem.name = nameInput.value.trim() || `Semester ${sem.id}`; saveToStorage(); });

  const collapseBtn = card.querySelector('.semester-collapse-btn');
  collapseBtn.addEventListener('click', () => {
    const collapsed = card.classList.toggle('collapsed');
    collapseBtn.querySelector('svg').style.transform = collapsed ? 'rotate(180deg)' : '';
    collapseBtn.setAttribute('aria-label', collapsed ? 'Expand semester' : 'Collapse semester');
  });

  card.querySelector('.semester-delete-btn').addEventListener('click', () => deleteSemester(sem.id));
  card.querySelector('.add-subject-btn').addEventListener('click', () => addSubject(sem.id));

  semestersContainer.appendChild(clone);
}

function renderAllSemesters() {
  semestersContainer.innerHTML = '';
  semesters.forEach(sem => {
    renderSemester(sem);
    sem.subjects.forEach(subj => renderSubjectRow(sem.id, subj));
    updateSemesterSummary(sem.id);
  });
}

function deleteSemester(semId) {
  if (semesters.length === 1) { showToast('At least one semester is required', 'error'); return; }
  semesters = semesters.filter(s => s.id !== semId);
  const card = semestersContainer.querySelector(`[data-semester-id="${semId}"]`);
  if (card) {
    Object.assign(card.style, { opacity: '0', transform: 'translateY(-8px)', transition: 'all 0.25s ease' });
    setTimeout(() => card.remove(), 250);
  }
  updateResults(); saveToStorage();
  showToast('Semester removed', 'info');
}

// ─── Subject Management ───────────────────────────────────────────────────────
function addSubject(semId) {
  const sem = semesters.find(s => s.id === semId);
  if (!sem) return;
  const id   = ++subjectCounter;
  const subj = { id, name: '', credits: '', grade: '' };
  sem.subjects.push(subj);
  renderSubjectRow(semId, subj);
  updateSemesterSummary(semId);
  saveToStorage();
}

function renderSubjectRow(semId, subj) {
  const card  = semestersContainer.querySelector(`[data-semester-id="${semId}"]`);
  if (!card) return;
  const tbody = card.querySelector('.subjects-tbody');

  const clone = subjectRowTemplate.content.cloneNode(true);
  const row   = clone.querySelector('.subject-row');
  row.dataset.subjectId = subj.id;

  const refreshNums = () => tbody.querySelectorAll('.subject-row').forEach((r, i) => { r.querySelector('.row-num').textContent = i + 1; });

  // Name
  const nameInput = row.querySelector('.subject-name-input');
  nameInput.value = subj.name;
  nameInput.addEventListener('input', () => { subj.name = nameInput.value; saveToStorage(); });

  // Credits
  const creditsInput = row.querySelector('.credits-input');
  const creditsError = row.querySelector('.credits-error');
  creditsInput.value = subj.credits;
  creditsInput.addEventListener('input', () => {
    const val = creditsInput.value, num = parseFloat(val);
    if (val === '' || isNaN(num) || num < 0 || num > 6 || !Number.isInteger(num)) {
      creditsInput.classList.add('error');
      creditsError.textContent = val === '' ? '' : 'Enter 0–6 (integer)';
      subj.credits = '';
    } else {
      creditsInput.classList.remove('error');
      creditsError.textContent = '';
      subj.credits = num;
    }
    updatePointsDisplay(row, subj);
    updateSemesterSummary(semId);
    updateResults();
    saveToStorage();
  });

  // Grade
  const gradeSelect = row.querySelector('.grade-select');
  const gradeError  = row.querySelector('.grade-error');
  gradeSelect.value = subj.grade;
  gradeSelect.addEventListener('change', () => {
    if (!gradeSelect.value) { gradeSelect.classList.add('error'); gradeError.textContent = 'Select a grade'; }
    else { gradeSelect.classList.remove('error'); gradeError.textContent = ''; }
    subj.grade = gradeSelect.value;
    applyGradeColor(gradeSelect);
    updatePointsDisplay(row, subj);
    updateSemesterSummary(semId);
    updateResults();
    saveToStorage();
  });
  if (subj.grade) applyGradeColor(gradeSelect);
  updatePointsDisplay(row, subj);

  // Delete
  row.querySelector('.delete-row-btn').addEventListener('click', () => {
    const sem = semesters.find(s => s.id === semId);
    if (!sem) return;
    if (sem.subjects.length === 1) { showToast('At least one subject is required per semester', 'error'); return; }
    sem.subjects = sem.subjects.filter(s => s.id !== subj.id);
    row.style.cssText = 'opacity:0;transition:opacity 0.2s ease;';
    setTimeout(() => { row.remove(); refreshNums(); updateSemesterSummary(semId); updateResults(); saveToStorage(); }, 200);
  });

  tbody.appendChild(clone);
  refreshNums();
}

function applyGradeColor(select) {
  const colors = { 'O': 'hsl(150,80%,65%)', 'A+': 'hsl(245,90%,75%)', 'A': 'hsl(195,90%,65%)', 'B+': 'hsl(270,80%,72%)', 'B': 'hsl(38,90%,65%)', 'P': 'hsl(25,80%,65%)', 'F': 'hsl(0,80%,65%)' };
  select.style.color = select.value ? (colors[select.value] || '') : '';
  select.style.fontWeight = select.value ? '700' : '';
}

function updatePointsDisplay(row, subj) {
  const el = row.querySelector('.points-display');
  if (subj.credits !== '' && subj.grade && subj.grade in GRADE_POINTS) {
    const was0 = el.textContent === '—';
    el.textContent = GRADE_POINTS[subj.grade] * subj.credits;
    if (was0) { el.classList.remove('has-value'); void el.offsetWidth; el.classList.add('has-value'); }
  } else {
    el.textContent = '—';
    el.classList.remove('has-value');
  }
}

// ─── Calculations ─────────────────────────────────────────────────────────────
function calcSGPA(sem) {
  let tc = 0, tp = 0, valid = false;
  for (const s of sem.subjects) {
    if (s.credits !== '' && s.grade && s.grade in GRADE_POINTS) {
      tc += s.credits; tp += GRADE_POINTS[s.grade] * s.credits; valid = true;
    }
  }
  if (!valid || tc === 0) return null;
  return { sgpa: tp / tc, credits: tc, points: tp };
}

function calcCGPA() {
  let tc = 0, tp = 0, n = 0;
  for (const sem of semesters) {
    const r = calcSGPA(sem);
    if (r) { tc += r.credits; tp += r.points; n++; }
  }
  if (!n || tc === 0) return null;
  return { cgpa: tp / tc, credits: tc, points: tp };
}

// ─── Semester Summary ─────────────────────────────────────────────────────────
function updateSemesterSummary(semId) {
  const sem  = semesters.find(s => s.id === semId);
  const card = semestersContainer.querySelector(`[data-semester-id="${semId}"]`);
  if (!sem || !card) return;
  const r = calcSGPA(sem);
  card.querySelector('.sem-credits-val').textContent = r ? r.credits : '0';
  card.querySelector('.sem-gp-val').textContent      = r ? r.points.toFixed(0) : '0';
  card.querySelector('.sem-sgpa-val').textContent    = r ? r.sgpa.toFixed(2) : '—';
  card.querySelector('.sgpa-value').textContent      = r ? r.sgpa.toFixed(2) : '—';
}

// ─── Update All Results ───────────────────────────────────────────────────────
function updateResults() {
  semesters.forEach(sem => updateSemesterSummary(sem.id));
  updateChart();

  const r = calcCGPA();
  const totalSubjects = semesters.reduce((a, s) => a + s.subjects.length, 0);

  statSemesters.textContent = semesters.length;
  statSubjects.textContent  = totalSubjects;
  statCredits.textContent   = r ? r.credits : 0;
  statCgpa.textContent      = r ? r.cgpa.toFixed(2) : '—';

  if (!r) {
    resultCgpa.textContent        = '—';
    resultCgpaSub.textContent     = 'Add valid grades to calculate';
    resultCredits.textContent     = '0';
    resultGradePoints.textContent = '0';
    meterFill.style.width  = '0%';
    meterThumb.style.left  = '0%';
    meterTrack.setAttribute('aria-valuenow', 0);
    meterRemark.textContent = '—';
    remarkBadge.className   = 'remark-badge';
    remarkIcon.textContent  = '🎓';
    remarkText.textContent  = 'Complete your semesters to see your performance remark';
    updateClassPrediction(null);
    return;
  }

  const cgpa    = r.cgpa;
  const cgpaFmt = cgpa.toFixed(2);

  resultCgpa.textContent        = cgpaFmt;
  resultCredits.textContent     = r.credits;
  resultGradePoints.textContent = r.points.toFixed(0);
  meterTrack.setAttribute('aria-valuenow', cgpa);

  const pct = (cgpa / 10) * 100;
  meterFill.style.width = `${pct}%`;
  meterThumb.style.left = `${pct}%`;

  let remark, icon, cls, sub;
  if      (cgpa >= 8.5) { remark = 'Outstanding Excellence'; icon = '🏆'; cls = 'excellent';        sub = 'Exceptional academic performance — Keep reaching for the stars!'; meterRemark.textContent = 'Outstanding'; }
  else if (cgpa >= 7.5) { remark = 'Excellent Performance';  icon = '⭐'; cls = 'excellent';        sub = "Strong academic achievement — You're doing amazingly well!"; meterRemark.textContent = 'Excellent'; }
  else if (cgpa >= 6.5) { remark = 'Good Performance';       icon = '👍'; cls = 'good';             sub = 'Solid academic standing — Keep up the great work!'; meterRemark.textContent = 'Good'; }
  else if (cgpa >= 5.5) { remark = 'Average Performance';    icon = '📚'; cls = 'average';          sub = 'Meeting expectations — A bit more effort will take you higher!'; meterRemark.textContent = 'Average'; }
  else if (cgpa >= 5.0) { remark = 'Below Average';          icon = '📈'; cls = 'average';          sub = 'Focus and consistent study will help you improve significantly.'; meterRemark.textContent = 'Below Average'; }
  else                  { remark = 'Needs Improvement';      icon = '💪'; cls = 'needs-improvement'; sub = "Don't give up! Seek help, study hard, and you'll bounce back!"; meterRemark.textContent = 'Needs Improvement'; }

  resultCgpaSub.textContent = `${cgpa >= 5 ? 'Passed' : 'Attention Needed'} — CGPA ${cgpaFmt}/10`;
  remarkBadge.className     = `remark-badge ${cls}`;
  remarkIcon.textContent    = icon;
  remarkText.textContent    = `${remark} — ${sub}`;
  updateClassPrediction(cgpa);
}

// ─── Reset ────────────────────────────────────────────────────────────────────
function confirmReset() {
  if (!window.confirm('⚠️ This will delete all semesters and subjects. Are you sure?')) return;
  semesters = []; semesterCounter = 0; subjectCounter = 0;
  profile   = { name: '', roll: '', branch: '', year: '' };
  semestersContainer.innerHTML = '';
  if (gpaChart) { gpaChart.destroy(); gpaChart = null; }
  applyProfileToForm();
  clearStorage();
  addSemester();
  updateResults();
  showToast('All data has been reset', 'info');
}

// ─── Local Storage ────────────────────────────────────────────────────────────
function saveToStorage() {
  try { localStorage.setItem('cgpa_data', JSON.stringify({ semesters, semesterCounter, subjectCounter, profile })); }
  catch (_) {}
}

function loadFromStorage() {
  try {
    const raw = localStorage.getItem('cgpa_data');
    if (!raw) return;
    const d = JSON.parse(raw);
    semesters       = d.semesters       || [];
    semesterCounter = d.semesterCounter || 0;
    subjectCounter  = d.subjectCounter  || 0;
    profile         = d.profile || { name: '', roll: '', branch: '', year: '' };
  } catch (_) { semesters = []; }
}

function clearStorage() { localStorage.removeItem('cgpa_data'); }

// ─── Blur Validation ──────────────────────────────────────────────────────────
function handleBlurValidation(e) {
  const t = e.target;
  if (t.classList.contains('credits-input')) {
    const v  = t.value;
    const ce = t.closest('td')?.querySelector('.credits-error');
    if (v && (isNaN(+v) || +v < 0 || +v > 6 || !Number.isInteger(+v))) {
      t.classList.add('error');
      if (ce) ce.textContent = 'Enter 0–6 (integer)';
    }
  }
  if (t.classList.contains('grade-select') && !t.value) {
    const ge = t.closest('td')?.querySelector('.grade-error');
    t.classList.add('error');
    if (ge) ge.textContent = 'Select a grade';
  }
}

// ─── Toast ────────────────────────────────────────────────────────────────────
function showToast(message, type = 'info') {
  const icons = { success: '✅', error: '❌', info: 'ℹ️' };
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span class="toast-icon">${icons[type] || 'ℹ️'}</span><span>${message}</span>`;
  toastContainer.appendChild(toast);
  setTimeout(() => { toast.classList.add('fade-out'); setTimeout(() => toast.remove(), 280); }, 3000);
}

// ─── Start (after all functions are defined) ──────────────────────────────────
applyDarkMode();
init();

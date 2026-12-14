// =======================================================
// LÓGICA FRONTEND PAGOS QR - EDS ORQUIDEAS (V1.0)
// =======================================================

const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbx77wGsFpfOruqtRYEqDcRZkI46R0dqFzI2RFdr1qGp11at4oFAJZ03Ff21PxZqQknq/exec';

// Estado actual de la transacción
let txActual = {
  id: '',
  fecha: '',
  islero: '',
  placa: '',
  celular: '',
  nombre: '',
  valor: 0,
  comprobante: '',
  fotoBase64: ''
};

// Elementos del DOM
const paso1 = document.getElementById('paso-1');
const paso2 = document.getElementById('paso-2');
const paso3 = document.getElementById('paso-3');
const loader = document.getElementById('loader');
const loaderText = document.getElementById('loader-text');

// Botones de montos rápidos
document.querySelectorAll('.btn-chip').forEach(btn => {
  btn.addEventListener('click', () => {
    document.getElementById('valor').value = btn.dataset.val;
  });
});

// -------------------------------------------------------
// PASO 1: GUARDAR PENDIENTE Y MOSTRAR QR
// -------------------------------------------------------
document.getElementById('form-registro').addEventListener('submit', async (e) => {
  e.preventDefault();

  txActual.islero = document.getElementById('islero').value;
  txActual.placa = document.getElementById('placa').value.trim().toUpperCase();
  txActual.celular = document.getElementById('celular').value.trim();
  txActual.nombre = document.getElementById('nombre').value.trim().toUpperCase();
  txActual.valor = Number(document.getElementById('valor').value);

  mostrarLoader('Registrando solicitud en base de datos...');

  try {
    const response = await fetch(SCRIPT_URL, {
      method: 'POST',
      body: JSON.stringify({
        action: 'registrar_pendiente',
        islero: txActual.islero,
        placa: txActual.placa,
        celular: txActual.celular,
        nombre: txActual.nombre,
        valor: txActual.valor
      })
    });

    const result = await response.json();

    if (result.status === 'success') {
      txActual.id = result.id_transaccion;
      txActual.fecha = result.fecha;

      // Actualizar vista Paso 2
      document.getElementById('lbl-id-tx').textContent = txActual.id;
      document.getElementById('lbl-valor-qr').textContent = formatearMoneda(txActual.valor);

      paso1.classList.add('hidden');
      paso2.classList.remove('hidden');
    } else {
      alert('Error al guardar: ' + result.message);
    }
  } catch (err) {
    alert('Error de conexión con el servidor. Verifique internet.');
    console.error(err);
  } finally {
    ocultarLoader();
  }
});

// -------------------------------------------------------
// COMPRESIÓN DE IMAGEN AL TOMAR FOTO
// -------------------------------------------------------
document.getElementById('foto-comprobante').addEventListener('change', function(e) {
  const file = e.target.files[0];
  if (!file) return;

  mostrarLoader('Optimizando foto del comprobante...');

  const reader = new FileReader();
  reader.onload = function(event) {
    const img = new Image();
    img.onload = function() {
      const canvas = document.createElement('canvas');
      const MAX_WIDTH = 700; // Tamaño mínimo legible para auditoría
      let width = img.width;
      let height = img.height;

      if (width > MAX_WIDTH) {
        height = Math.round((height * MAX_WIDTH) / width);
        width = MAX_WIDTH;
      }

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);

      // Exportar a JPEG calidad 0.65 (~60-90 KB)
      const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.65);
      txActual.fotoBase64 = compressedDataUrl;

      // Calcular peso aproximado en KB
      const sizeKB = Math.round((compressedDataUrl.length * 3) / 4 / 1024);

      document.getElementById('img-preview').src = compressedDataUrl;
      document.getElementById('peso-foto').textContent = `Foto optimizada: ${sizeKB} KB (Lista para validar)`;
      document.getElementById('preview-container').classList.remove('hidden');
      ocultarLoader();
    };
    img.src = event.target.result;
  };
  reader.readAsDataURL(file);
});

// -------------------------------------------------------
// PASO 2: CONFIRMAR PAGO Y GENERAR TIRILLA
// -------------------------------------------------------
document.getElementById('form-confirmacion').addEventListener('submit', async (e) => {
  e.preventDefault();

  if (!txActual.fotoBase64) {
    alert('Por favor tome la foto del comprobante de pago antes de continuar.');
    return;
  }

  txActual.comprobante = document.getElementById('comprobante').value.trim().toUpperCase();

  mostrarLoader('Validando pago y guardando soporte...');

  try {
    const response = await fetch(SCRIPT_URL, {
      method: 'POST',
      body: JSON.stringify({
        action: 'confirmar_pago',
        id_transaccion: txActual.id,
        comprobante: txActual.comprobante,
        imagen_base64: txActual.fotoBase64
      })
    });

    const result = await response.json();

    if (result.status === 'success') {
      llenarTirilla();
      paso2.classList.add('hidden');
      paso3.classList.remove('hidden');
    } else {
      alert('Error al confirmar pago: ' + result.message);
    }
  } catch (err) {
    alert('Error de red al confirmar el pago.');
    console.error(err);
  } finally {
    ocultarLoader();
  }
});

// -------------------------------------------------------
// TIRILLA Y CONTROLES FINALES
// -------------------------------------------------------
function llenarTirilla() {
  document.getElementById('t-id').textContent = txActual.id;
  document.getElementById('t-fecha').textContent = txActual.fecha;
  document.getElementById('t-islero').textContent = txActual.islero;
  document.getElementById('t-placa').textContent = txActual.placa;
  document.getElementById('t-nombre').textContent = txActual.nombre;
  document.getElementById('t-celular').textContent = txActual.celular;
  document.getElementById('t-comprobante').textContent = txActual.comprobante;
  document.getElementById('t-valor').textContent = formatearMoneda(txActual.valor);
}

document.getElementById('btn-imprimir').addEventListener('click', () => {
  window.print();
});

document.getElementById('btn-nuevo').addEventListener('click', () => {
  document.getElementById('form-registro').reset();
  document.getElementById('form-confirmacion').reset();
  document.getElementById('preview-container').classList.add('hidden');
  txActual = { id: '', fecha: '', islero: '', placa: '', celular: '', nombre: '', valor: 0, comprobante: '', fotoBase64: '' };

  paso3.classList.add('hidden');
  paso1.classList.remove('hidden');
});

// Utilidades
function formatearMoneda(num) {
  return '$' + Number(num).toLocaleString('es-CO');
}

function mostrarLoader(texto) {
  loaderText.textContent = texto;
  loader.classList.remove('hidden');
}

function ocultarLoader() {
  loader.classList.add('hidden');
}

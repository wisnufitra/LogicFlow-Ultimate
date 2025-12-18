/* =========================================
   LOGICFLOW ULTIMATE - CORE ENGINE
   Version: 3.0 (Final Stable)
   ========================================= */

// --- DOM REFERENCES ---
const canvas = document.getElementById('logicCanvas');
const ctx = canvas.getContext('2d');
const zoomDisplay = document.getElementById('zoom-level');
const coordDisplay = document.getElementById('coord-info');
const countDisplay = document.getElementById('comp-count');

// Set Canvas Full Size
canvas.width = window.innerWidth - 280; // Dikurangi lebar sidebar
canvas.height = window.innerHeight;

// --- VIEWPORT STATE (PAN & ZOOM) ---
let view = { x: 0, y: 0, scale: 1.0 };
let isPanning = false;
let startPanX = 0, startPanY = 0;

// --- SIMULATION STATE ---
let components = [];
let wires = [];
let nextId = 1; // Counter untuk ID unik komponen

// Interaction State
let isDragging = false;
let dragComp = null;
let dragOffset = { x: 0, y: 0 };
let startDragPos = { x: 0, y: 0 }; // Untuk membedakan klik vs geser

// Wiring State
let isWiring = false;
let wireStart = null;
let mouseWorld = { x: 0, y: 0 }; // Posisi mouse di dunia virtual (setelah zoom/pan)

// CONFIG
const GRID_SIZE = 20;
const NODE_R = 6; // Radius titik koneksi

/* =========================================
   CLASSES (OOP STRUKTUR)
   ========================================= */

// 1. CLASS NODE (Titik Koneksi Input/Output)
class Node {
    constructor(parent, type, x, y, id) {
        this.parent = parent; // Komponen pemilik node ini
        this.type = type;     // 'IN' atau 'OUT'
        this.relX = x;        // Posisi relatif thd komponen
        this.relY = y;
        this.id = id;         // ID unik dalam komponen ('A', 'B', 'Q', dll)
        this.value = 0;       // Nilai sinyal (0 atau 1)
    }

    // Mendapatkan posisi absolut di dunia (World Coordinates)
    getWorldPos() {
        return {
            x: this.parent.x + this.relX,
            y: this.parent.y + this.relY
        };
    }

    // Cek apakah mouse berada di atas node ini
    isHovered(mx, my) {
        const p = this.getWorldPos();
        // Hitbox sedikit lebih besar dari visual agar mudah diklik
        return Math.hypot(mx - p.x, my - p.y) < NODE_R + 4;
    }
}

// 2. CLASS COMPONENT (Gerbang Logika & IO)
class Component {
    constructor(type, x, y) {
        this.id = nextId++;
        this.type = type;
        // Snap to grid saat inisialisasi
        this.x = Math.round(x / GRID_SIZE) * GRID_SIZE;
        this.y = Math.round(y / GRID_SIZE) * GRID_SIZE;
        this.w = 60; 
        this.h = 40;
        this.inputs = [];
        this.outputs = [];
        
        // Internal States
        this.state = 0; 
        this.lastClk = 0; // Memori untuk edge detection (Flip-Flop)

        this.initNodes();
    }

    // Setup input/output nodes berdasarkan tipe komponen
    initNodes() {
        const cy = this.h / 2; // Center Y
        
        // --- LOGIC GATES ---
        if (['AND','OR','NAND','NOR','XOR','XNOR'].includes(this.type)) {
            this.inputs.push(new Node(this, 'IN', -10, cy-10, 'A'));
            this.inputs.push(new Node(this, 'IN', -10, cy+10, 'B'));
            this.outputs.push(new Node(this, 'OUT', this.w+10, cy, 'Q'));
        }
        else if (this.type === 'NOT') {
            this.w = 50;
            this.inputs.push(new Node(this, 'IN', -10, cy, 'A'));
            this.outputs.push(new Node(this, 'OUT', this.w+10, cy, 'Q'));
        }
        // --- INPUTS ---
        else if (this.type === 'SWITCH') {
            this.w = 40;
            this.outputs.push(new Node(this, 'OUT', this.w+10, cy, 'Q'));
        }
        else if (this.type === 'CLOCK') {
            this.w = 40;
            this.outputs.push(new Node(this, 'OUT', this.w+10, cy, 'Q'));
        }
        // --- OUTPUTS ---
        else if (this.type === 'BULB') {
            this.w = 40;
            this.inputs.push(new Node(this, 'IN', -10, cy, 'A'));
        }
        // --- ADVANCED (FLIP-FLOP) ---
        else if (this.type === 'JKFF') {
            this.w = 80; this.h = 80;
            // Inputs: J, K, Clock
            this.inputs.push(new Node(this, 'IN', -10, 20, 'J'));
            this.inputs.push(new Node(this, 'IN', -10, 40, 'CLK'));
            this.inputs.push(new Node(this, 'IN', -10, 60, 'K'));
            // Outputs: Q, Q' (Q not)
            this.outputs.push(new Node(this, 'OUT', this.w+10, 20, 'Q'));
            this.outputs.push(new Node(this, 'OUT', this.w+10, 60, 'Qn')); 
        }
    }

    // Helper: Ambil nilai dari kabel yang terhubung ke Input Node tertentu
    getInputValue(nodeId) {
        const node = this.inputs.find(n => n.id === nodeId);
        if(!node) return 0;
        
        // Cari kabel yang ujungnya (end) adalah node ini
        const wire = wires.find(w => w.end === node);
        return wire ? wire.start.value : 0;
    }

    // LOGIKA UTAMA (Berjalan setiap frame)
    compute() {
        if (this.type === 'SWITCH') {
            // State diubah oleh User Click, tidak ada logika otomatis di sini
        } 
        else if (this.type === 'CLOCK') {
            // Berkedip setiap 1000ms (1 Hz)
            const time = Date.now();
            this.state = Math.floor(time / 500) % 2; 
        }
        else if (this.type === 'BULB') {
            this.state = this.getInputValue('A');
        }
        else {
            // Logic Gates & Flip Flops
            const A = this.getInputValue('A');
            const B = this.getInputValue('B');

            let res = 0;
            switch(this.type) {
                case 'AND': res = A && B; break;
                case 'OR':  res = A || B; break;
                case 'NOT': res = !A; break;
                case 'NAND': res = !(A && B); break;
                case 'NOR':  res = !(A || B); break;
                case 'XOR':  res = A ^ B; break;
                case 'XNOR': res = !(A ^ B); break;
                
                case 'JKFF':
                    // JK Flip Flop (Triggered on Rising Edge 0->1)
                    const J = this.getInputValue('J');
                    const K = this.getInputValue('K');
                    const Clk = this.getInputValue('CLK');
                    
                    // Deteksi perubahan Clock dari 0 ke 1
                    if (this.lastClk === 0 && Clk === 1) {
                        if(J===0 && K===0) { /* No Change */ }
                        else if(J===0 && K===1) { this.state = 0; } // Reset
                        else if(J===1 && K===0) { this.state = 1; } // Set
                        else if(J===1 && K===1) { this.state = !this.state; } // Toggle
                    }
                    this.lastClk = Clk; // Simpan state clock untuk frame berikutnya
                    
                    // Update outputs
                    this.outputs[0].value = this.state ? 1 : 0;
                    this.outputs[1].value = this.state ? 0 : 1;
                    return; // Return karena output JKFF diset manual di atas
            }
            this.state = res ? 1 : 0;
        }

        // Propagasi nilai state ke semua Output Nodes
        this.outputs.forEach(n => n.value = this.state);
    }

    draw(ctx) {
        const cx = this.x + this.w/2;
        const cy = this.y + this.h/2;

        // Draw Body Component
        ctx.fillStyle = '#2b2b36'; // Warna dasar
        
        // Warna Border (Kuning jika LED Nyala)
        ctx.strokeStyle = (this.type === 'BULB' && this.state) ? '#ffeb3b' : '#666';
        ctx.lineWidth = 2;
        
        ctx.beginPath();
        
        // Bentuk Visual
        if(this.type==='BULB') {
            ctx.arc(cx, cy, 15, 0, Math.PI*2);
            ctx.fillStyle = this.state ? '#ffeb3b' : '#111'; // Kuning / Hitam
            if(this.state) {
                ctx.shadowBlur = 15; ctx.shadowColor = '#ffeb3b'; // Glow effect
            }
        } 
        else if(this.type==='CLOCK') {
             ctx.rect(this.x, this.y, this.w, this.h);
             ctx.fillStyle = this.state ? '#2196f3' : '#111'; // Biru kedip
        } 
        else if(this.type==='SWITCH') {
             ctx.rect(this.x, this.y, this.w, this.h);
             ctx.fillStyle = this.state ? '#00ff9d' : '#111'; // Hijau nyala
             if(this.state) {
                 ctx.shadowBlur = 10; ctx.shadowColor = '#00ff9d';
             }
        } 
        else {
             // Gerbang Logika (Rounded Rect)
             ctx.roundRect(this.x, this.y, this.w, this.h, 6);
        }
        
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0; // Reset glow

        // Draw Label Text
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 12px JetBrains Mono';
        ctx.textAlign = 'center'; 
        ctx.textBaseline = 'middle';
        
        let txt = this.type;
        if(this.type==='SWITCH') txt = this.state ? 'ON' : 'OFF';
        if(this.type==='CLOCK') txt = 'CLK';
        if(this.type==='BULB') txt = '';
        if(this.type.includes('Gate')) txt = this.type.replace('Gate','');
        
        ctx.fillText(txt, cx, cy);

        // Draw Nodes (Input/Output dots)
        [...this.inputs, ...this.outputs].forEach(n => {
            const p = n.getWorldPos();
            ctx.beginPath();
            ctx.arc(p.x, p.y, NODE_R, 0, Math.PI*2);
            
            // Warna Node
            if(n.type==='OUT') {
                ctx.fillStyle = n.value ? '#00ff9d' : '#444';
            } else {
                // Input node ikut warna kabel yang nancep
                ctx.fillStyle = this.getInputValue(n.id) ? '#00ff9d' : '#fff';
            }
            
            ctx.fill();
            
            // Hover effect pada node
            if(n.isHovered(mouseWorld.x, mouseWorld.y)) {
                ctx.strokeStyle = '#fff'; 
                ctx.lineWidth = 2;
                ctx.stroke();
            }
        });
    }
}

// 3. CLASS WIRE (Kabel Penghubung)
class Wire {
    constructor(start, end) {
        this.start = start; // Output Node
        this.end = end;     // Input Node
    }

    draw(ctx) {
        const p1 = this.start.getWorldPos();
        // Jika kabel belum selesai ditarik (end null), ikut posisi mouse
        const p2 = this.end ? this.end.getWorldPos() : mouseWorld;

        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        
        // Logika Bezier Curve agar kabel melengkung indah
        const dx = Math.abs(p2.x - p1.x) * 0.6; // Kelengkungan
        ctx.bezierCurveTo(p1.x + dx, p1.y, p2.x - dx, p2.y, p2.x, p2.y);

        // Warna kabel (Hijau Neon jika High, Abu jika Low)
        const isHigh = this.start.value === 1;
        ctx.strokeStyle = isHigh ? '#00ff9d' : '#555';
        ctx.lineWidth = 3;
        
        if(isHigh) {
            ctx.shadowBlur = 8; ctx.shadowColor = '#00ff9d';
        }
        
        ctx.stroke();
        ctx.shadowBlur = 0;
    }
}

/* =========================================
   CORE FUNCTIONS
   ========================================= */

// Game Loop / Render Loop
function loop() {
    // 1. Compute Logic (Update state semua komponen)
    components.forEach(c => c.compute());

    // 2. Reset Canvas (Hapus layar)
    // Penting: Reset transform dulu sebelum clearRect
    ctx.setTransform(1, 0, 0, 1, 0, 0); 
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 3. Draw Grid Background (Efek bergerak saat panning)
    drawGrid();

    // 4. Apply Zoom & Pan Transform
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);

    // 5. Draw Objects
    wires.forEach(w => w.draw(ctx));
    
    // Kabel sementara yang sedang ditarik user
    if(isWiring && wireStart) {
        new Wire(wireStart, null).draw(ctx);
    }

    components.forEach(c => c.draw(ctx));

    requestAnimationFrame(loop);
}

// Fungsi menggambar Grid titik-titik
function drawGrid() {
    ctx.save();
    const step = GRID_SIZE * view.scale;
    const offX = view.x % step;
    const offY = view.y % step;

    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    
    // Loop optimized agar tidak menggambar di luar layar
    for(let x = offX; x < canvas.width; x += step) {
        for(let y = offY; y < canvas.height; y += step) {
            ctx.fillRect(x, y, 2, 2);
        }
    }
    ctx.restore();
}

// Konversi Koordinat Mouse Layar -> Koordinat Dunia (Memperhitungkan Zoom & Pan)
function screenToWorld(sx, sy) {
    return {
        x: (sx - view.x) / view.scale,
        y: (sy - view.y) / view.scale
    };
}

/* =========================================
   INPUT HANDLING (MOUSE & INTERACTION)
   ========================================= */

// MOUSE MOVE
canvas.addEventListener('mousemove', e => {
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    
    // Update posisi mouse dunia
    mouseWorld = screenToWorld(mx, my);
    
    // Update Info Koordinat UI
    coordDisplay.innerText = `X: ${Math.round(mouseWorld.x)}, Y: ${Math.round(mouseWorld.y)}`;

    // Aksi 1: Panning (Geser Layar)
    if(isPanning) {
        view.x = mx - startPanX;
        view.y = my - startPanY;
        return;
    }

    // Aksi 2: Dragging Komponen
    if(isDragging && dragComp) {
        // Pindahkan komponen + Snap to Grid
        dragComp.x = Math.round((mouseWorld.x - dragOffset.x) / GRID_SIZE) * GRID_SIZE;
        dragComp.y = Math.round((mouseWorld.y - dragOffset.y) / GRID_SIZE) * GRID_SIZE;
    }
});

// MOUSE DOWN (KLIK)
canvas.addEventListener('mousedown', e => {
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    // Tombol Kiri (0)
    if(e.button === 0) {
        
        // 1. CEK NODES (Apakah mau wiring?) -> Prioritas Tertinggi
        for(let c of components) {
            for(let n of [...c.outputs, ...c.inputs]) {
                if(n.isHovered(mouseWorld.x, mouseWorld.y)) {
                    if(n.type === 'OUT') {
                        // Mulai tarik kabel
                        isWiring = true; wireStart = n; return;
                    } else if(n.type === 'IN' && isWiring) {
                        // Selesai tarik kabel -> Simpan
                        wires.push(new Wire(wireStart, n));
                        isWiring = false; wireStart = null; return;
                    }
                }
            }
        }

        // 2. CEK KOMPONEN (Select / Drag / Toggle) -> Prioritas Kedua
        // Loop terbalik agar yang paling atas dicek duluan
        for(let i=components.length-1; i>=0; i--) {
            let c = components[i];
            if(mouseWorld.x > c.x && mouseWorld.x < c.x + c.w &&
               mouseWorld.y > c.y && mouseWorld.y < c.y + c.h) {
                
                // Mulai Drag (Untuk SEMUA komponen termasuk switch)
                isDragging = true;
                dragComp = c;
                // Hitung offset agar kursor tidak 'lompat' ke pojok kiri atas komponen
                dragOffset.x = mouseWorld.x - c.x;
                dragOffset.y = mouseWorld.y - c.y;
                
                // Simpan posisi awal untuk membedakan KLIK vs GESER
                startDragPos = { x: c.x, y: c.y };
                return; 
            }
        }

        // 3. GESER LAYAR (PANNING) -> Prioritas Terakhir
        if(isWiring) { isWiring = false; wireStart = null; } // Batal wiring jika klik kosong
        
        isPanning = true;
        startPanX = mx - view.x;
        startPanY = my - view.y;
        canvas.style.cursor = 'grabbing';
    }
});

// MOUSE UP (LEPAS KLIK)
canvas.addEventListener('mouseup', () => {
    // Logika Pintar: Switch Toggle
    // Jika komponen adalah SWITCH, DAN posisi tidak berubah (tidak digeser),
    // Maka itu dianggap KLIK (Toggle)
    if (isDragging && dragComp && dragComp.type === 'SWITCH') {
        if (dragComp.x === startDragPos.x && dragComp.y === startDragPos.y) {
            dragComp.state = !dragComp.state;
        }
    }

    // Reset Semua Flag
    isPanning = false;
    isDragging = false;
    dragComp = null;
    canvas.style.cursor = 'crosshair';
});

// MOUSE WHEEL (ZOOM)
canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const zoomIntensity = 0.1;
    const wheel = e.deltaY < 0 ? 1 : -1;
    const zoom = Math.exp(wheel * zoomIntensity);
    
    // Zoom ke arah kursor mouse
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    view.x = mx - (mx - view.x) * zoom;
    view.y = my - (my - view.y) * zoom;
    view.scale *= zoom;

    zoomDisplay.innerText = Math.round(view.scale * 100) + "%";
});

// KLIK KANAN (HAPUS)
canvas.addEventListener('contextmenu', e => {
    e.preventDefault(); // Matikan menu klik kanan browser
    
    // Cek komponen di bawah mouse
    for(let i=components.length-1; i>=0; i--) {
        let c = components[i];
        if(mouseWorld.x > c.x && mouseWorld.x < c.x + c.w &&
           mouseWorld.y > c.y && mouseWorld.y < c.y + c.h) {
            
            // Hapus semua kabel yang terhubung ke komponen ini
            wires = wires.filter(w => w.start.parent !== c && w.end.parent !== c);
            
            // Hapus komponen
            components.splice(i, 1);
            countDisplay.innerText = components.length;
            return;
        }
    }
    
    // Fitur Tambahan: Hapus Kabel jika diklik kanan (Deteksi jarak dekat)
    // (Logic simplified for basic functionality)
});

/* =========================================
   DRAG & DROP (DARI SIDEBAR)
   ========================================= */

// Fungsi global untuk drag start HTML
window.drag = function(ev) {
    ev.dataTransfer.setData("type", ev.target.dataset.type);
}

canvas.addEventListener('dragover', e => e.preventDefault());
canvas.addEventListener('drop', e => {
    e.preventDefault();
    const type = e.dataTransfer.getData("type");
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    
    // Konversi posisi drop layar ke posisi dunia
    const wPos = screenToWorld(mx, my);
    
    components.push(new Component(type, wPos.x, wPos.y));
    countDisplay.innerText = components.length;
});

/* =========================================
   SAVE / LOAD / RESET
   ========================================= */

window.saveCircuit = function() {
    // Serialize components & wires
    const data = {
        components: components.map(c => ({
            type: c.type, x: c.x, y: c.y, id: c.id
        })),
        wires: wires.map(w => ({
            // Simpan referensi ID node dan ID komponen
            startCompId: w.start.parent.id,
            startNodeId: w.start.id,
            endCompId: w.end.parent.id,
            endNodeId: w.end.id
        }))
    };
    localStorage.setItem('logicCircuit', JSON.stringify(data));
    alert("Rangkaian Berhasil Disimpan!");
}

window.loadCircuit = function() {
    const json = localStorage.getItem('logicCircuit');
    if(!json) return alert("Tidak ada data tersimpan.");
    
    const data = JSON.parse(json);
    components = [];
    wires = [];
    
    // 1. Recreate Components
    data.components.forEach(cData => {
        const c = new Component(cData.type, cData.x, cData.y);
        c.id = cData.id; // Restore ID lama
        components.push(c);
    });
    // Update nextId agar komponen baru tidak bentrok ID
    if(components.length > 0) {
        nextId = Math.max(...components.map(c => c.id)) + 1;
    }

    // 2. Recreate Wires
    data.wires.forEach(wData => {
        const startComp = components.find(c => c.id === wData.startCompId);
        const endComp = components.find(c => c.id === wData.endCompId);
        
        if(startComp && endComp) {
            // Cari node yang sesuai ID
            const startNode = startComp.outputs.find(n => n.id === wData.startNodeId);
            const endNode = endComp.inputs.find(n => n.id === wData.endNodeId);
            
            if(startNode && endNode) {
                wires.push(new Wire(startNode, endNode));
            }
        }
    });
    
    countDisplay.innerText = components.length;
}

window.clearCanvas = function() {
    if(confirm("Hapus seluruh area kerja?")) {
        components = []; wires = [];
        countDisplay.innerText = 0;
        nextId = 1;
    }
}

window.resetView = function() {
    view = { x: 0, y: 0, scale: 1.0 };
    zoomDisplay.innerText = "100%";
}

// Window Resize Handling
window.addEventListener('resize', () => {
    canvas.width = window.innerWidth - 280;
    canvas.height = window.innerHeight;
});

// Jalankan Engine
loop();
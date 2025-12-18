# ⚡ LogicFlow Ultimate

**LogicFlow Ultimate** adalah simulator rangkaian logika digital berbasis web dengan fitur CAD (Computer-Aided Design) lengkap.

Dibangun menggunakan **Vanilla JavaScript (OOP)** dan **HTML5 Canvas API**, simulator ini memungkinkan mahasiswa dan hobiis elektronika untuk merancang, mensimulasikan, dan menyimpan rangkaian digital tanpa instalasi software berat.

![Status](https://img.shields.io/badge/Status-Stable-green?style=for-the-badge)
![Tech](https://img.shields.io/badge/Tech-HTML5%20Canvas%20%7C%20JS%20OOP-blue?style=for-the-badge)

## ✨ Fitur Unggulan

### 1. Infinite Workspace (CAD Experience)
- **Pan & Zoom:** Geser area kerja tanpa batas dan Zoom In/Out menggunakan mouse wheel.
- **Snap-to-Grid:** Komponen otomatis menempel pada grid agar rapi.

### 2. Komponen Lengkap
- **Basic Gates:** AND, OR, NOT.
- **Advanced Gates:** NAND, NOR, XOR, XNOR.
- **Sequential Logic:** JK Flip-Flop (dengan edge detection) dan Clock Pulse.
- **I/O:** Switch Interaktif dan LED Indicator.

### 3. Smart Wiring System
- **Bezier Curves:** Kabel melengkung otomatis yang estetis.
- **Real-time Signal:** Kabel berubah warna (Hijau Neon) saat dialiri sinyal High (1).

### 4. Manajemen Proyek
- **Save & Load:** Simpan rangkaian ke LocalStorage browser agar tidak hilang.
- **Drag & Drop:** Antarmuka intuitif untuk mengambil komponen.

## 🎮 Cara Menggunakan

1.  **Navigasi:**
    - **Zoom:** Putar Scroll Mouse.
    - **Geser Layar (Pan):** Klik Kiri & Tahan di area kosong.
2.  **Merangkai:**
    - Drag komponen dari sidebar kiri.
    - Klik titik Output komponen -> Tarik ke titik Input komponen lain.
3.  **Interaksi:**
    - Klik Switch untuk mengubah logika (0/1).
    - Klik Kanan komponen untuk menghapus.

## 🛠️ Teknologi
Project ini dibuat murni menggunakan JavaScript tanpa Framework, mendemonstrasikan pemahaman mendalam tentang:
- Object-Oriented Programming (Class Component, Node, Wire).
- HTML5 Canvas Rendering & Transformation Matrix.
- Event Handling & Coordinate Mapping (Screen to World).

---
*Developed by Wisnu Fitra | Poltek Nuklir Student Project*
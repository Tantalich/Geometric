/**
 * Geometric Game Hub Engine
 * A minimalist logic game hub featuring Origami Sandbox, Tangram, and Path Weaver.
 */

// ==========================================================================
// TANGRAM CONFIG DATA
// ==========================================================================

const TANGRAM_PIECES = [
    { id: 0, type: "LT", points: "-100,33.3 100,33.3 0,-66.7", colorClass: "tg-p-1" },
    { id: 1, type: "LT", points: "-100,33.3 100,33.3 0,-66.7", colorClass: "tg-p-2" },
    { id: 2, type: "MT", points: "-70,23.3 70,23.3 0,-46.7", colorClass: "tg-p-3" },
    { id: 3, type: "ST", points: "-50,16.7 50,16.7 0,-33.3", colorClass: "tg-p-4" },
    { id: 4, type: "ST", points: "-50,16.7 50,16.7 0,-33.3", colorClass: "tg-p-5" },
    { id: 5, type: "SQ", points: "-50,-50 50,-50 50,50 -50,50", colorClass: "tg-p-6" },
    { id: 6, type: "PR", points: "-75,-25 25,-25 75,25 -25,25", colorClass: "tg-p-7" }
];

const TANGRAM_LEVELS = {
    house: {
        name: "Дом",
        targets: [
            { id: 0, type: "LT", x: 300, y: 500, theta: 90 },
            { id: 1, type: "LT", x: 500, y: 500, theta: 270 },
            { id: 2, type: "MT", x: 400, y: 365, theta: 180 },
            { id: 3, type: "ST", x: 350, y: 415, theta: 0 },
            { id: 4, type: "ST", x: 450, y: 415, theta: 180 },
            { id: 5, type: "SQ", x: 400, y: 465, theta: 0 },
            { id: 6, type: "PR", x: 400, y: 565, theta: 90 }
        ]
    },
    fox: {
        name: "Лиса",
        targets: [
            { id: 0, type: "LT", x: 350, y: 460, theta: 45 },
            { id: 1, type: "LT", x: 450, y: 460, theta: 135 },
            { id: 2, type: "MT", x: 520, y: 520, theta: 45 },
            { id: 3, type: "ST", x: 350, y: 265, theta: 0 },
            { id: 4, type: "ST", x: 450, y: 265, theta: 90 },
            { id: 5, type: "SQ", x: 400, y: 320, theta: 45 },
            { id: 6, type: "PR", x: 280, y: 520, theta: 135 }
        ]
    },
    swan: {
        name: "Лебедь",
        targets: [
            { id: 0, type: "LT", x: 380, y: 450, theta: 45 },
            { id: 1, type: "LT", x: 450, y: 520, theta: 135 },
            { id: 2, type: "MT", x: 320, y: 520, theta: 180 },
            { id: 3, type: "ST", x: 280, y: 240, theta: 45 },
            { id: 4, type: "ST", x: 500, y: 450, theta: 135 },
            { id: 5, type: "SQ", x: 430, y: 390, theta: 0 },
            { id: 6, type: "PR", x: 320, y: 310, theta: 45 }
        ]
    }
};

// ==========================================================================
// GAME 1: ORIGAMI SANDBOX ENGINE
// ==========================================================================

class OrigamiEditor {
    constructor(hub) {
        this.hub = hub;
        this.polygons = [];
        this.paperW = 212;
        this.paperH = 300;
        this.currentColor = "#ff7675";
        this.isDragging = false;

        // Pan State
        this.panModeActive = false;
        this.panX = 0;
        this.panY = 0;
        this.dragStartSVG = null;
        this.dragStartPan = null;

        // Fold State
        this.dragStart = null;
        this.dragCurrent = null;

        // History State
        this.history = [];
        this.historyIndex = -1;

        // Config limits
        this.MAX_LAYERS = 7;
        this.OVERLAP_THRESHOLD = 3;
        this.SNAP_THRESHOLD = 10;

        // DOM Elements
        this.svg = document.getElementById("origami-screen");
        this.viewportGroup = document.getElementById("viewport-group");
        this.gameContainer = document.getElementById("origami-container");
        this.paperGroup = document.getElementById("paper-group");
        this.interactionLayer = document.getElementById("interaction-layer");
        this.foldAxis = document.getElementById("fold-axis");
        this.dragTrail = document.getElementById("drag-trail");
        this.snapGuideV = document.getElementById("snap-guide-v");
        this.snapGuideH = document.getElementById("snap-guide-h");

        // UI Controls
        this.sizeBtns = document.querySelectorAll(".size-btn");
        this.inputW = document.getElementById("custom-w");
        this.inputH = document.getElementById("custom-h");
        this.resetBtn = document.getElementById("reset-btn");
        this.panBtn = document.getElementById("pan-tool-btn");
        this.undoBtn = document.getElementById("undo-btn");
        this.redoBtn = document.getElementById("redo-btn");

        this.initEventListeners();
        this.setupColorPalette();
        this.resetPaper(true);
    }

    load() {
        // Bind active window & SVG events
        this.svg.addEventListener("mousedown", this.handleSVGMousedown);
        this.svg.addEventListener("touchstart", this.handleSVGMousedown, { passive: false });

        window.addEventListener("mousemove", this.doDrag);
        window.addEventListener("mouseup", this.stopDrag);
        window.addEventListener("touchmove", this.doDrag, { passive: false });
        window.addEventListener("touchend", this.stopDrag);

        window.addEventListener("keydown", this.handleKeyDown);
        window.addEventListener("keyup", this.handleKeyUp);

        this.render();
    }

    unload() {
        // Unbind window & SVG events to prevent leaks
        this.svg.removeEventListener("mousedown", this.handleSVGMousedown);
        this.svg.removeEventListener("touchstart", this.handleSVGMousedown);

        window.removeEventListener("mousemove", this.doDrag);
        window.removeEventListener("mouseup", this.stopDrag);
        window.removeEventListener("touchmove", this.doDrag);
        window.removeEventListener("touchend", this.stopDrag);

        window.removeEventListener("keydown", this.handleKeyDown);
        window.removeEventListener("keyup", this.handleKeyUp);

        this.isDragging = false;
        this.dragStart = null;
        this.dragCurrent = null;
        if (this.dragTrail) this.dragTrail.style.display = "none";
        if (this.foldAxis) {
            this.foldAxis.style.opacity = "0";
            this.foldAxis.style.display = "none";
        }
        if (this.snapGuideV) this.snapGuideV.style.opacity = "0";
        if (this.snapGuideH) this.snapGuideH.style.opacity = "0";
    }

    // --- HISTORY MANAGEMENT ---
    pushState() {
        if (this.historyIndex < this.history.length - 1) {
            this.history = this.history.slice(0, this.historyIndex + 1);
        }

        const statePolys = this.polygons.map(poly => ({
            layer: poly.layer,
            points: poly.points.map(p => ({ x: p.x, y: p.y }))
        }));

        this.history.push({
            polygons: statePolys,
            paperW: this.paperW,
            paperH: this.paperH,
            color: this.currentColor
        });

        this.historyIndex++;
        this.updateHistoryButtons();
    }

    undo() {
        if (this.historyIndex > 0) {
            this.historyIndex--;
            this.restoreState();
        }
    }

    redo() {
        if (this.historyIndex < this.history.length - 1) {
            this.historyIndex++;
            this.restoreState();
        }
    }

    restoreState() {
        const state = this.history[this.historyIndex];

        this.polygons = state.polygons.map(poly => ({
            layer: poly.layer,
            points: poly.points.map(p => ({ x: p.x, y: p.y }))
        }));

        this.paperW = state.paperW;
        this.paperH = state.paperH;
        this.inputW.value = this.paperW;
        this.inputH.value = this.paperH;

        this.sizeBtns.forEach(btn => {
            if (parseInt(btn.getAttribute("data-w")) === this.paperW &&
                parseInt(btn.getAttribute("data-h")) === this.paperH) {
                btn.classList.add("active");
            } else {
                btn.classList.remove("active");
            }
        });

        this.currentColor = state.color;
        document.documentElement.style.setProperty('--paper-color', this.currentColor);
        document.querySelectorAll(".color-dot").forEach(dot => {
            if (dot.getAttribute("data-color") === this.currentColor) {
                dot.classList.add("active");
            } else {
                dot.classList.remove("active");
            }
        });

        this.updateHistoryButtons();
        this.render();
    }

    updateHistoryButtons() {
        this.undoBtn.disabled = this.historyIndex <= 0;
        this.redoBtn.disabled = this.historyIndex >= this.history.length - 1;
    }

    // --- CORE GAMEPLAY ---
    resetPaper(isInit = false) {
        const cx = 400;
        const cy = 400;
        const hw = this.paperW / 2;
        const hh = this.paperH / 2;

        this.polygons = [
            {
                layer: 0,
                points: [
                    { x: cx - hw, y: cy - hh },
                    { x: cx + hw, y: cy - hh },
                    { x: cx + hw, y: cy + hh },
                    { x: cx - hw, y: cy + hh }
                ]
            }
        ];

        this.panX = 0;
        this.panY = 0;
        this.updateViewport();
        this.render();

        if (!isInit) this.pushState();
    }

    updateViewport() {
        this.viewportGroup.setAttribute("transform", `translate(${this.panX}, ${this.panY})`);
    }

    getBisector(p1, p2) {
        const mx = (p1.x + p2.x) / 2;
        const my = (p1.y + p2.y) / 2;
        const nx = p2.x - p1.x;
        const ny = p2.y - p1.y;
        const c = -(nx * mx + ny * my);
        return { A: nx, B: ny, C: c };
    }

    getDistance(p, line) {
        return line.A * p.x + line.B * p.y + line.C;
    }

    getIntersection(p1, p2, line) {
        const d1 = this.getDistance(p1, line);
        const d2 = this.getDistance(p2, line);
        const t = d1 / (d1 - d2);
        return {
            x: p1.x + t * (p2.x - p1.x),
            y: p1.y + t * (p2.y - p1.y)
        };
    }

    reflectPoint(p, line) {
        const d = this.getDistance(p, line);
        const normSq = line.A * line.A + line.B * line.B;
        return {
            x: p.x - 2 * line.A * d / normSq,
            y: p.y - 2 * line.B * d / normSq
        };
    }

    clipPolygon(poly, line) {
        const stationary = [];
        const folding = [];
        const pts = poly.points;
        const EPSILON = 0.0001;

        for (let i = 0; i < pts.length; i++) {
            const v1 = pts[i];
            const v2 = pts[(i + 1) % pts.length];
            const d1 = this.getDistance(v1, line);
            const d2 = this.getDistance(v2, line);

            if (d1 >= -EPSILON) stationary.push(v1);
            if (d1 <= EPSILON) folding.push(v1);

            if ((d1 > EPSILON && d2 < -EPSILON) || (d1 < -EPSILON && d2 > EPSILON)) {
                const intersect = this.getIntersection(v1, v2, line);
                stationary.push(intersect);
                folding.push(intersect);
            }
        }

        return {
            stationary: stationary.length >= 3 ? stationary : null,
            folding: folding.length >= 3 ? folding : null
        };
    }

    validateFold(line) {
        let maxLayer = -1;
        this.polygons.forEach(p => { if (p.layer > maxLayer) maxLayer = p.layer; });
        if (maxLayer >= this.MAX_LAYERS) {
            this.hub.showToast("Бумага слишком толстая для складывания в этом месте.");
            return false;
        }

        const normSq = line.A * line.A + line.B * line.B;
        const normLine = { A: line.A / Math.sqrt(normSq), B: line.B / Math.sqrt(normSq), C: line.C / Math.sqrt(normSq) };

        for (const poly of this.polygons) {
            const pts = poly.points;
            for (let i = 0; i < pts.length; i++) {
                const v1 = pts[i];
                const v2 = pts[(i + 1) % pts.length];

                const d1 = this.getDistance(v1, normLine);
                const d2 = this.getDistance(v2, normLine);

                if (Math.abs(d1) < this.OVERLAP_THRESHOLD && Math.abs(d2) < this.OVERLAP_THRESHOLD) {
                    this.hub.showToast("Невозможно сложить прямо по существующему краю.");
                    return false;
                }
            }
        }
        return true;
    }

    cullDuplicates(polygons) {
        const unique = [];
        const seen = new Set();

        for (const poly of polygons) {
            const sortedPts = poly.points.map(p => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).sort().join('|');
            const hash = `${poly.layer}::${sortedPts}`;

            if (!seen.has(hash)) {
                seen.add(hash);
                unique.push(poly);
            }
        }
        return unique;
    }

    executeFold(p1, p2) {
        if (Math.hypot(p2.x - p1.x, p2.y - p1.y) < 10) return;

        const line = this.getBisector(p1, p2);

        if (!this.validateFold(line)) {
            this.svg.classList.add("shake");
            setTimeout(() => this.svg.classList.remove("shake"), 300);
            return;
        }

        const newPolygons = [];
        let maxLayer = -1;
        this.polygons.forEach(p => { if (p.layer > maxLayer) maxLayer = p.layer; });

        this.polygons.forEach(poly => {
            const { stationary, folding } = this.clipPolygon(poly, line);
            if (stationary) {
                newPolygons.push({ points: stationary, layer: poly.layer });
            }
            if (folding) {
                const reflected = folding.map(p => this.reflectPoint(p, line));
                reflected.reverse();
                const newLayer = maxLayer + 1 + (maxLayer - poly.layer);
                newPolygons.push({ points: reflected, layer: newLayer });
            }
        });

        this.polygons = this.cullDuplicates(newPolygons);
        this.render();
        this.pushState();
    }

    // --- INTERACTION LOGIC ---
    getSVGCoords(e) {
        const point = this.svg.createSVGPoint();
        if (e.touches && e.touches.length > 0) {
            point.x = e.touches[0].clientX;
            point.y = e.touches[0].clientY;
        } else {
            point.x = e.clientX;
            point.y = e.clientY;
        }
        const svgMatrix = this.svg.getScreenCTM().inverse();
        return point.matrixTransform(svgMatrix);
    }

    handleSVGMousedown = (e) => {
        if (!this.panModeActive) return;
        this.isDragging = true;
        const coords = this.getSVGCoords(e);
        this.dragStartSVG = coords;
        this.dragStartPan = { x: this.panX, y: this.panY };
        e.preventDefault();
    }

    startFoldDrag = (e, x, y) => {
        if (this.panModeActive) return;
        this.isDragging = true;
        this.dragStart = { x, y };
        this.dragCurrent = { x, y };

        this.dragTrail.style.display = "block";
        this.foldAxis.style.display = "block";
        this.foldAxis.style.opacity = "1";

        this.updateDragVisuals();
        e.preventDefault();
        e.stopPropagation();
    }

    doDrag = (e) => {
        if (!this.isDragging) return;

        const coords = this.getSVGCoords(e);

        if (this.panModeActive && this.dragStartSVG) {
            let dx = coords.x - this.dragStartSVG.x;
            let dy = coords.y - this.dragStartSVG.y;
            let targetX = this.dragStartPan.x + dx;
            let targetY = this.dragStartPan.y + dy;

            // Snap view to center
            if (Math.abs(targetX) < 15) {
                targetX = 0;
                this.snapGuideV.style.opacity = "1";
            } else {
                this.snapGuideV.style.opacity = "0";
            }

            if (Math.abs(targetY) < 15) {
                targetY = 0;
                this.snapGuideH.style.opacity = "1";
            } else {
                this.snapGuideH.style.opacity = "0";
            }

            this.panX = targetX;
            this.panY = targetY;
            this.updateViewport();

        } else if (this.dragStart) {
            let cx = coords.x - this.panX;
            let cy = coords.y - this.panY;

            // Snapping to existing vertices or center
            const snapPoints = [{ x: 400, y: 400 }];
            this.polygons.forEach(poly => {
                poly.points.forEach(p => snapPoints.push(p));
            });

            for (const sp of snapPoints) {
                if (Math.hypot(sp.x - cx, sp.y - cy) < this.SNAP_THRESHOLD) {
                    if (Math.hypot(sp.x - this.dragStart.x, sp.y - this.dragStart.y) > 1) {
                        cx = sp.x;
                        cy = sp.y;
                        break;
                    }
                }
            }

            this.dragCurrent = { x: cx, y: cy };
            this.updateDragVisuals();
        }
    }

    stopDrag = () => {
        if (!this.isDragging) return;
        this.isDragging = false;

        this.snapGuideV.style.opacity = "0";
        this.snapGuideH.style.opacity = "0";

        if (this.panModeActive) {
            this.dragStartSVG = null;
        } else if (this.dragStart) {
            this.dragTrail.style.display = "none";
            this.foldAxis.style.opacity = "0";
            setTimeout(() => this.foldAxis.style.display = "none", 300);
            this.executeFold(this.dragStart, this.dragCurrent);
            this.dragStart = null;
        }
    }

    updateDragVisuals() {
        this.dragTrail.setAttribute("x1", this.dragStart.x);
        this.dragTrail.setAttribute("y1", this.dragStart.y);
        this.dragTrail.setAttribute("x2", this.dragCurrent.x);
        this.dragTrail.setAttribute("y2", this.dragCurrent.y);

        if (Math.hypot(this.dragCurrent.x - this.dragStart.x, this.dragCurrent.y - this.dragStart.y) > 5) {
            const line = this.getBisector(this.dragStart, this.dragCurrent);
            const mx = (this.dragStart.x + this.dragCurrent.x) / 2;
            const my = (this.dragStart.y + this.dragCurrent.y) / 2;
            const vx = -line.B;
            const vy = line.A;
            const len = Math.hypot(vx, vy);
            const nx = vx / len;
            const ny = vy / len;

            this.foldAxis.setAttribute("x1", mx + nx * 2000);
            this.foldAxis.setAttribute("y1", my + ny * 2000);
            this.foldAxis.setAttribute("x2", mx - nx * 2000);
            this.foldAxis.setAttribute("y2", my - ny * 2000);
        }
    }

    render() {
        this.paperGroup.innerHTML = "";
        this.interactionLayer.innerHTML = "";
        this.polygons.sort((a, b) => a.layer - b.layer);

        const uniquePoints = new Map();

        this.polygons.forEach((poly) => {
            const polygonEl = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
            const pointsStr = poly.points.map(p => `${p.x},${p.y}`).join(" ");
            polygonEl.setAttribute("points", pointsStr);
            polygonEl.setAttribute("class", `layer-${poly.layer}`);
            polygonEl.setAttribute("fill", this.currentColor || "#ff7675");

            this.paperGroup.appendChild(polygonEl);

            poly.points.forEach(p => {
                const key = `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
                uniquePoints.set(key, p);
            });
        });

        uniquePoints.forEach((p) => {
            const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
            circle.setAttribute("cx", p.x);
            circle.setAttribute("cy", p.y);
            circle.setAttribute("r", "10");
            circle.setAttribute("class", "handle");
            circle.style.transformOrigin = `${p.x}px ${p.y}px`;

            circle.addEventListener("mousedown", (e) => this.startFoldDrag(e, p.x, p.y));
            circle.addEventListener("touchstart", (e) => this.startFoldDrag(e, p.x, p.y), { passive: false });

            this.interactionLayer.appendChild(circle);
        });
    }

    setupColorPalette() {
        const dots = document.querySelectorAll(".color-dot");
        dots.forEach(dot => {
            dot.addEventListener("click", (e) => {
                const color = e.target.getAttribute("data-color");
                if (color === this.currentColor) return;

                dots.forEach(d => d.classList.remove("active"));
                e.target.classList.add("active");
                this.currentColor = color;
                document.documentElement.style.setProperty('--paper-color', color);
                this.pushState();
            });
        });

        const activeDot = document.querySelector(".color-dot.active");
        if (activeDot) {
            this.currentColor = activeDot.getAttribute("data-color");
            document.documentElement.style.setProperty('--paper-color', this.currentColor);
        }
    }

    setPanMode(active) {
        this.panModeActive = active;
        if (active) {
            this.gameContainer.classList.add("pan-mode");
            this.panBtn.classList.add("active");
            this.interactionLayer.style.pointerEvents = "none";
        } else {
            this.gameContainer.classList.remove("pan-mode");
            this.panBtn.classList.remove("active");
            this.interactionLayer.style.pointerEvents = "auto";
        }
    }

    handleKeyDown = (e) => {
        if (e.target.tagName === "INPUT") return;

        if (e.code === "Space" && !this.panModeActive) {
            this.setPanMode(true);
        }

        // Shortcuts: Ctrl+Z / Ctrl+Y
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
            e.preventDefault();
            if (e.shiftKey) {
                this.redo();
            } else {
                this.undo();
            }
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
            e.preventDefault();
            this.redo();
        }
    }

    handleKeyUp = (e) => {
        if (e.code === "Space" && this.panModeActive) {
            this.setPanMode(false);
        }
    }

    initEventListeners() {
        this.panBtn.addEventListener("click", () => this.setPanMode(!this.panModeActive));
        this.undoBtn.addEventListener("click", () => this.undo());
        this.redoBtn.addEventListener("click", () => this.redo());
        this.resetBtn.addEventListener("click", () => this.resetPaper());

        this.sizeBtns.forEach(btn => {
            btn.addEventListener("click", (e) => {
                this.sizeBtns.forEach(b => b.classList.remove("active"));
                e.target.classList.add("active");

                this.paperW = parseInt(e.target.getAttribute("data-w"));
                this.paperH = parseInt(e.target.getAttribute("data-h"));

                this.inputW.value = this.paperW;
                this.inputH.value = this.paperH;
                this.resetPaper();
            });
        });

        const updateCustomSize = () => {
            this.sizeBtns.forEach(b => b.classList.remove("active"));
            this.paperW = Math.max(50, Math.min(800, parseInt(this.inputW.value) || 200));
            this.paperH = Math.max(50, Math.min(800, parseInt(this.inputH.value) || 200));
            this.resetPaper();
        };

        this.inputW.addEventListener("change", updateCustomSize);
        this.inputH.addEventListener("change", updateCustomSize);
    }
}

// ==========================================================================
// GAME 2: MINIMALIST GEOMETRIC TANGRAM
// ==========================================================================

class TangramGame {
    constructor(hub) {
        this.hub = hub;
        this.svg = document.getElementById("tangram-screen");
        this.silhouetteGroup = document.getElementById("tangram-silhouette");
        this.piecesGroup = document.getElementById("tangram-pieces");

        this.currentLevel = "house"; // house, fox, swan
        this.pieces = [];
        this.activePiece = null;
        this.selectedPieceId = null;
        this.dragOffset = null;

        this.levels = TANGRAM_LEVELS;
        this.pieceTemplates = TANGRAM_PIECES;

        this.initUI();
    }

    initUI() {
        const selectBtns = document.querySelectorAll(".select-btn");
        selectBtns.forEach(btn => {
            btn.addEventListener("click", (e) => {
                selectBtns.forEach(b => b.classList.remove("active"));
                e.target.classList.add("active");
                this.currentLevel = e.target.getAttribute("data-tangram");
                this.startLevel();
            });
        });

        const resetBtn = document.getElementById("tangram-reset-btn");
        if (resetBtn) {
            resetBtn.addEventListener("click", () => this.startLevel());
        }
    }

    load() {
        this.startLevel();
        // Bind window drag listeners
        window.addEventListener("mousemove", this.handleMouseMove);
        window.addEventListener("mouseup", this.handleMouseUp);
        window.addEventListener("touchmove", this.handleMouseMove, { passive: false });
        window.addEventListener("touchend", this.handleMouseUp);
        window.addEventListener("keydown", this.handleKeyDown);
        this.svg.addEventListener("wheel", this.handleWheel, { passive: false });
    }

    unload() {
        window.removeEventListener("mousemove", this.handleMouseMove);
        window.removeEventListener("mouseup", this.handleMouseUp);
        window.removeEventListener("touchmove", this.handleMouseMove);
        window.removeEventListener("touchend", this.handleMouseUp);
        window.removeEventListener("keydown", this.handleKeyDown);
        this.svg.removeEventListener("wheel", this.handleWheel);

        this.piecesGroup.innerHTML = "";
        this.silhouetteGroup.innerHTML = "";
        this.activePiece = null;
        this.selectedPieceId = null;
    }

    startLevel() {
        // Place pieces on left/right side columns out of the silhouette center
        this.pieces = this.pieceTemplates.map((tmpl, idx) => {
            let cx, cy;
            if (idx < 3) {
                cx = 90;
                cy = 180 + idx * 200;
            } else {
                cx = 710;
                cy = 130 + (idx - 3) * 170;
            }
            return {
                id: tmpl.id,
                type: tmpl.type,
                points: tmpl.points,
                colorClass: tmpl.colorClass,
                cx: cx,
                cy: cy,
                rotation: Math.floor(Math.random() * 4) * 90, // 0, 90, 180, 270 degrees
                isSnapped: false
            };
        });

        this.activePiece = null;
        this.selectedPieceId = null;
        this.renderSilhouette();
        this.renderPieces();
    }

    renderSilhouette() {
        this.silhouetteGroup.innerHTML = "";
        const level = this.levels[this.currentLevel];
        level.targets.forEach(target => {
            const pieceTemplate = this.pieceTemplates.find(p => p.id === target.id);
            const poly = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
            poly.setAttribute("points", pieceTemplate.points);
            poly.setAttribute("class", "silhouette-shape");
            poly.setAttribute("transform", `translate(${target.x}, ${target.y}) rotate(${target.theta})`);
            this.silhouetteGroup.appendChild(poly);
        });
    }

    renderPieces() {
        this.piecesGroup.innerHTML = "";
        this.pieces.forEach(p => {
            const poly = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
            poly.setAttribute("points", p.points);

            let classes = `tangram-piece ${p.colorClass}`;
            if (p.isSnapped) classes += " snapped";
            if (this.selectedPieceId === p.id) classes += " selected";
            poly.setAttribute("class", classes);
            poly.setAttribute("transform", `translate(${p.cx}, ${p.cy}) rotate(${p.rotation})`);
            poly.setAttribute("data-id", p.id);

            poly.addEventListener("mousedown", (e) => this.startDrag(e, p));
            poly.addEventListener("touchstart", (e) => this.startDrag(e, p), { passive: false });

            this.piecesGroup.appendChild(poly);
        });
    }

    getSVGCoords(e) {
        const point = this.svg.createSVGPoint();
        if (e.touches && e.touches.length > 0) {
            point.x = e.touches[0].clientX;
            point.y = e.touches[0].clientY;
        } else {
            point.x = e.clientX;
            point.y = e.clientY;
        }
        const svgMatrix = this.svg.getScreenCTM().inverse();
        return point.matrixTransform(svgMatrix);
    }

    startDrag(e, piece) {
        e.preventDefault();
        e.stopPropagation();

        this.activePiece = piece;
        this.selectedPieceId = piece.id;
        piece.isSnapped = false;

        const coords = this.getSVGCoords(e);
        this.dragOffset = { x: coords.x - piece.cx, y: coords.y - piece.cy };

        this.renderPieces();
    }

    handleMouseMove = (e) => {
        if (!this.activePiece) return;
        e.preventDefault();

        const coords = this.getSVGCoords(e);
        this.activePiece.cx = Math.max(20, Math.min(780, coords.x - this.dragOffset.x));
        this.activePiece.cy = Math.max(20, Math.min(780, coords.y - this.dragOffset.y));

        const polyEl = this.piecesGroup.querySelector(`polygon[data-id="${this.activePiece.id}"]`);
        if (polyEl) {
            polyEl.setAttribute("transform", `translate(${this.activePiece.cx}, ${this.activePiece.cy}) rotate(${this.activePiece.rotation})`);
        }
    }

    handleMouseUp = (e) => {
        if (!this.activePiece) return;

        const p = this.activePiece;
        this.activePiece = null;

        this.checkSnaps(p);
        this.renderPieces();
        this.checkWinState();
    }

    handleWheel = (e) => {
        const hoveredId = e.target.getAttribute("data-id");
        let targetPiece = null;

        if (hoveredId !== null) {
            targetPiece = this.pieces.find(p => p.id === parseInt(hoveredId));
        } else if (this.selectedPieceId !== null) {
            targetPiece = this.pieces.find(p => p.id === this.selectedPieceId);
        }

        if (targetPiece) {
            e.preventDefault();
            this.selectedPieceId = targetPiece.id;
            targetPiece.isSnapped = false;
            targetPiece.rotation = (targetPiece.rotation + (e.deltaY > 0 ? 15 : -15) + 360) % 360;
            this.checkSnaps(targetPiece);
            this.renderPieces();
            this.checkWinState();
        }
    }

    handleKeyDown = (e) => {
        if (this.selectedPieceId === null) return;
        const selected = this.pieces.find(p => p.id === this.selectedPieceId);
        if (!selected) return;

        if (e.key === "ArrowLeft") {
            e.preventDefault();
            selected.isSnapped = false;
            selected.rotation = (selected.rotation - 15 + 360) % 360;
            this.checkSnaps(selected);
            this.renderPieces();
            this.checkWinState();
        } else if (e.key === "ArrowRight") {
            e.preventDefault();
            selected.isSnapped = false;
            selected.rotation = (selected.rotation + 15) % 360;
            this.checkSnaps(selected);
            this.renderPieces();
            this.checkWinState();
        }
    }

    checkSnaps(p) {
        const level = this.levels[this.currentLevel];
        const matchingTargets = level.targets.filter(t => t.type === p.type);

        for (const target of matchingTargets) {
            // Target occupied by ANOTHER piece?
            const isOccupied = this.pieces.some(other => other !== p && other.isSnapped && Math.hypot(other.cx - target.x, other.cy - target.y) < 2);
            if (isOccupied) continue;

            const dist = Math.hypot(p.cx - target.x, p.cy - target.y);

            // Compute angle difference based on shapes symmetry
            let diff = 0;
            if (p.type === "SQ") {
                diff = Math.abs((p.rotation - target.theta) % 90);
                if (diff > 45) diff = 90 - diff;
            } else if (p.type === "PR") {
                diff = Math.abs((p.rotation - target.theta) % 180);
                if (diff > 90) diff = 180 - diff;
            } else {
                diff = Math.abs((p.rotation - target.theta) % 360);
                if (diff > 180) diff = 360 - diff;
            }

            // Snap tolerances: < 22px distance and < 20 degrees orientation
            if (dist < 22 && diff < 20) {
                p.cx = target.x;
                p.cy = target.y;

                if (p.type === "SQ") {
                    p.rotation = target.theta + Math.round((p.rotation - target.theta) / 90) * 90;
                } else if (p.type === "PR") {
                    p.rotation = target.theta + Math.round((p.rotation - target.theta) / 180) * 180;
                } else {
                    p.rotation = target.theta;
                }

                p.isSnapped = true;
                this.hub.showToast(`Фигура встала на место!`);
                break;
            }
        }
    }

    checkWinState() {
        const allSnapped = this.pieces.every(p => p.isSnapped);
        if (allSnapped) {
            setTimeout(() => {
                this.hub.triggerWin("Танграм пройден!", "Вы прекрасно расположили все геометрические фигуры в соответствии с силуэтом.", () => {
                    const levelKeys = Object.keys(this.levels);
                    const currIndex = levelKeys.indexOf(this.currentLevel);
                    const nextIndex = (currIndex + 1) % levelKeys.length;
                    const nextKey = levelKeys[nextIndex];

                    const selectBtns = document.querySelectorAll(".select-btn");
                    selectBtns.forEach(btn => {
                        if (btn.getAttribute("data-tangram") === nextKey) {
                            btn.classList.add("active");
                        } else {
                            btn.classList.remove("active");
                        }
                    });

                    this.currentLevel = nextKey;
                    this.startLevel();
                });
            }, 300);
        }
    }
}

// ==========================================================================
// GAME 3: PATH WEAVER / LINE VECTOR PUZZLE
// ==========================================================================

class SymmetryronGame {
    constructor(hub) {
        this.hub = hub;
        this.svg = document.getElementById("symmetryron-screen");
        this.gridGroup = document.getElementById("symmetryron-grid");

        this.currentLevel = 1;
        this.gameMode = "free"; // "free" or "puzzle"
        this.currentColor = "#ff7675";
        
        // 8x8 board state (colors for cells, initially null/empty)
        this.board = Array(8).fill(null).map(() => Array(8).fill(null));

        this.levels = {
            1: {
                // simple cross pattern
                pattern: [
                    [0, 3], [0, 4],
                    [1, 3], [1, 4],
                    [2, 3], [2, 4],
                    [3, 0], [3, 1], [3, 2], [3, 3], [3, 4], [3, 5], [3, 6], [3, 7],
                    [4, 0], [4, 1], [4, 2], [4, 3], [4, 4], [4, 5], [4, 6], [4, 7],
                    [5, 3], [5, 4],
                    [6, 3], [6, 4],
                    [7, 3], [7, 4]
                ].map(([r, c]) => ({ r, c, color: "#ff7675" }))
            },
            2: {
                // outer ring + center diamond
                pattern: [
                    // ring
                    [0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7],
                    [7, 0], [7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6], [7, 7],
                    [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [6, 0],
                    [1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7],
                    // center diamond/square
                    [3, 3], [3, 4], [4, 3], [4, 4]
                ].map(([r, c]) => ({ 
                    r, 
                    c, 
                    color: (r === 3 || r === 4) && (c === 3 || c === 4) ? "#74b9ff" : "#ffeaa7" 
                }))
            },
            3: {
                // target star/pattern
                pattern: [
                    // corners
                    [0, 0], [0, 7], [7, 0], [7, 7],
                    // inner X shape
                    [1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6],
                    [1, 6], [2, 5], [3, 4], [4, 3], [5, 2], [6, 1],
                    // outer diamond corners
                    [0, 3], [0, 4], [7, 3], [7, 4], [3, 0], [4, 0], [3, 7], [4, 7]
                ].map(([r, c]) => ({
                    r,
                    c,
                    color: (r === c || r + c === 7) ? "#55efc4" : "#a29bfe"
                }))
            }
        };

        this.initUI();
    }

    initUI() {
        // Mode Switches
        const freeBtn = document.getElementById("sym-mode-free");
        const puzzleBtn = document.getElementById("sym-mode-puzzle");
        const puzzleOptions = document.getElementById("sym-puzzle-options");

        if (freeBtn) {
            freeBtn.addEventListener("click", () => {
                freeBtn.classList.add("active");
                puzzleBtn.classList.remove("active");
                puzzleOptions.style.display = "none";
                this.gameMode = "free";
                this.resetBoardState();
            });
        }

        if (puzzleBtn) {
            puzzleBtn.addEventListener("click", () => {
                puzzleBtn.classList.add("active");
                freeBtn.classList.remove("active");
                puzzleOptions.style.display = "block";
                this.gameMode = "puzzle";
                this.loadLevel();
            });
        }

        // Level Switches
        const levelBtns = document.querySelectorAll("[data-sym-level]");
        levelBtns.forEach(btn => {
            btn.addEventListener("click", (e) => {
                levelBtns.forEach(b => b.classList.remove("active"));
                e.target.classList.add("active");
                this.currentLevel = parseInt(e.target.getAttribute("data-sym-level"));
                this.loadLevel();
            });
        });

        // Color palette selection
        const palette = document.getElementById("sym-color-palette");
        if (palette) {
            const dots = palette.querySelectorAll(".sym-color-dot");
            dots.forEach(dot => {
                dot.addEventListener("click", (e) => {
                    dots.forEach(d => d.classList.remove("active"));
                    e.target.classList.add("active");
                    this.currentColor = e.target.getAttribute("data-color");
                });
            });
        }

        // Reset button
        const resetBtn = document.getElementById("symmetryron-reset-btn");
        if (resetBtn) {
            resetBtn.addEventListener("click", () => {
                this.resetBoardState();
            });
        }
    }

    load() {
        this.resetBoardState();
        if (this.gameMode === "puzzle") {
            this.loadLevel();
        }
    }

    unload() {
        this.gridGroup.innerHTML = "";
    }

    resetBoardState() {
        this.board = Array(8).fill(null).map(() => Array(8).fill(null));
        this.render();
    }

    loadLevel() {
        this.board = Array(8).fill(null).map(() => Array(8).fill(null));
        this.render();
        this.renderPreview();
    }

    renderPreview() {
        const previewSvg = document.getElementById("sym-preview-screen");
        if (!previewSvg) return;
        previewSvg.innerHTML = "";

        const lvl = this.levels[this.currentLevel];
        if (!lvl) return;

        // Draw 8x8 preview grid
        const cellSize = 10; // 80 / 8 = 10
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
                rect.setAttribute("x", c * cellSize);
                rect.setAttribute("y", r * cellSize);
                rect.setAttribute("width", cellSize);
                rect.setAttribute("height", cellSize);
                
                // Find if target has color for this cell
                const cellTarget = lvl.pattern.find(p => p.r === r && p.c === c);
                const color = cellTarget ? cellTarget.color : "rgba(100, 116, 139, 0.08)";
                
                rect.setAttribute("fill", color);
                rect.setAttribute("class", "sym-preview-cell");
                previewSvg.appendChild(rect);
            }
        }
    }

    handleCellClick(r, c) {
        // If current cell already matches currentColor, clear it to null (along with symmetry reflections)
        const isCurrentlyColored = this.board[r][c] === this.currentColor;
        const targetColor = isCurrentlyColored ? null : this.currentColor;

        // Apply mirror reflections across horizontal & vertical axes
        const cellsToPaint = [
            { r: r, c: c },
            { r: r, c: 7 - c },
            { r: 7 - r, c: c },
            { r: 7 - r, c: 7 - c }
        ];

        cellsToPaint.forEach(cell => {
            this.board[cell.r][cell.c] = targetColor;
        });

        this.render();

        if (this.gameMode === "puzzle") {
            this.checkWinState();
        }
    }

    render() {
        this.gridGroup.innerHTML = "";
        const cellSize = 100; // 800 / 8 = 100

        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
                rect.setAttribute("x", c * cellSize);
                rect.setAttribute("y", r * cellSize);
                rect.setAttribute("width", cellSize);
                rect.setAttribute("height", cellSize);

                const color = this.board[r][c] || "transparent";
                rect.setAttribute("fill", color);
                rect.setAttribute("class", "sym-cell");
                
                rect.addEventListener("click", () => this.handleCellClick(r, c));
                rect.addEventListener("touchstart", (e) => {
                    e.preventDefault();
                    this.handleCellClick(r, c);
                }, { passive: false });

                this.gridGroup.appendChild(rect);
            }
        }
    }

    checkWinState() {
        const lvl = this.levels[this.currentLevel];
        if (!lvl) return;

        let match = true;
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const boardColor = this.board[r][c];
                const targetCell = lvl.pattern.find(p => p.r === r && p.c === c);
                const targetColor = targetCell ? targetCell.color : null;

                if (boardColor !== targetColor) {
                    match = false;
                    break;
                }
            }
            if (!match) break;
        }

        if (match) {
            setTimeout(() => {
                this.hub.triggerWin("Симметрия достигнута!", `Вы великолепно воссоздали Узор ${this.currentLevel}!`, () => {
                    if (this.currentLevel < 3) {
                        const nextLevel = this.currentLevel + 1;
                        const levelBtns = document.querySelectorAll("[data-sym-level]");
                        levelBtns.forEach(btn => {
                            if (parseInt(btn.getAttribute("data-sym-level")) === nextLevel) {
                                btn.classList.add("active");
                            } else {
                                btn.classList.remove("active");
                            }
                        });
                        this.currentLevel = nextLevel;
                        this.loadLevel();
                    } else {
                        this.hub.showToast("Все узоры решены! Возвращение к Уровню 1.");
                        const levelBtns = document.querySelectorAll("[data-sym-level]");
                        levelBtns.forEach(btn => {
                            if (parseInt(btn.getAttribute("data-sym-level")) === 1) {
                                btn.classList.add("active");
                            } else {
                                btn.classList.remove("active");
                            }
                        });
                        this.currentLevel = 1;
                        this.loadLevel();
                    }
                });
            }, 300);
        }
    }
}

// ==========================================================================
// CENTRAL SYSTEM STATE MANAGER (HUB CONTROLLER)
// ==========================================================================

class GameHub {
    constructor() {
        this.activeGame = null;

        // Modals
        this.winModal = document.getElementById("win-modal");
        this.winTitle = document.getElementById("win-title");
        this.winMessage = document.getElementById("win-message");
        this.winBtn = document.getElementById("win-action-btn");
        this.winCallback = null;

        this.winBtn.addEventListener("click", () => {
            this.winModal.classList.remove("show");
            if (this.winCallback) {
                this.winCallback();
                this.winCallback = null;
            }
        });

        // Instantiate Game Modules
        this.games = {
            origami: new OrigamiEditor(this),
            tangram: new TangramGame(this),
            symmetryron: new SymmetryronGame(this)
        };

        this.initGlobalEvents();
        this.switchGame("origami"); // Default boot game
    }

    initGlobalEvents() {
        // Theme toggle listener
        const themeBtn = document.getElementById("theme-toggle");
        if (themeBtn) {
            themeBtn.addEventListener("click", () => {
                document.body.classList.toggle("dark-theme");
            });
        }

        // Sidebar navigation items
        const navItems = document.querySelectorAll(".nav-item");
        navItems.forEach(item => {
            item.addEventListener("click", (e) => {
                const gameKey = e.currentTarget.getAttribute("data-game");
                if (gameKey === this.activeGame) return;

                navItems.forEach(i => i.classList.remove("active"));
                e.currentTarget.classList.add("active");

                this.switchGame(gameKey);
            });
        });
    }

    switchGame(gameKey) {
        if (this.activeGame) {
            // Unload active module and remove event listeners
            this.games[this.activeGame].unload();

            // Hide old workspace container and secondary controls panel
            document.getElementById(`${this.activeGame}-container`).classList.remove("active");
            document.getElementById(`${this.activeGame}-controls`).classList.remove("active");
        }

        this.activeGame = gameKey;

        // Show active workspace container and control panel
        document.getElementById(`${gameKey}-container`).classList.add("active");
        document.getElementById(`${gameKey}-controls`).classList.add("active");

        // Load new game logic
        this.games[gameKey].load();

        const namesRu = {
            origami: "Песочница оригами",
            tangram: "Геометрический танграм",
            symmetryron: "Зеркальный Симметрон"
        };
        this.showToast(`Активно: ${namesRu[gameKey] || gameKey}`);
    }

    showToast(message) {
        const container = document.getElementById("toast-container");
        if (!container) return;

        const toast = document.createElement("div");
        toast.className = "toast";
        toast.innerText = message;
        container.appendChild(toast);

        // Force reflow
        toast.offsetHeight;
        toast.classList.add("show");

        setTimeout(() => {
            toast.classList.remove("show");
            setTimeout(() => toast.remove(), 300);
        }, 2500);
    }

    triggerWin(title, message, callback) {
        this.winTitle.innerText = title;
        this.winMessage.innerText = message;
        this.winCallback = callback;
        this.winModal.classList.add("show");
    }
}

// Bootstrap
window.addEventListener("DOMContentLoaded", () => {
    window.hub = new GameHub();
});
"use client";
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
    UtensilsCrossed, Pizza, Beef, Sandwich, Salad, Beer,
    CupSoda, Martini, BottleWine, GlassWater, Beaker,
    CakeSlice, Hamburger, Milk, X, Trash2, ShoppingCart, ChevronLeft,
} from "lucide-react";
import Loader from "@/components/Loader";
import { swalBase } from "@/lib/swalConfig";
import Portal from "@/components/Portal";
import { useRouter } from "next/navigation";
import { useCategoryConfigs } from "@/hooks/useCategoryConfigs";
import MenuImg from "@/components/MenuImg";

type OpcionGrupo = { titulo: string; choices: string[] };

type MenuItem = {
    _id: string;
    nombre: string;
    descripcion?: string;
    precio: number;
    categoria: string;
    categoriasExtra?: string[];
    imagen?: string;
    activo: boolean;
    activoCliente?: boolean;
    opciones?: OpcionGrupo[];
};

type CartLine = {
    lineId: string;
    menuItemId: string;
    cantidad: number;
    nota: string;
    opcionesSeleccionadas: Record<string, string>;
    carnes?: number; // solo para HAMBURGUESAS
};

const formatPrice = (value: number) =>
    new Intl.NumberFormat("es-AR", { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(value);

const PRECIO_CARNE_EXTRA = 4000;
const BEBIDAS_CATS = ["CERVEZAS", "VINOS", "ESPUMANTES Y SIDRAS", "GASEOSAS", "JARROS", "COCKTAILS", "WHISKY", "MEDIDAS"];
const MAIN_ORDER = ["PARRILLA", "PIZZAS", "MILANESAS", "HAMBURGUESAS", "SANDWICHES", "PICADAS", "ENSALADAS", "FRITURAS", "BEBIDAS", "POSTRE Y CAFE"];

const categoryImages: Record<string, string> = {
    PARRILLA: "/parrilla.jpg",
    PIZZAS: "/pizzas.jpg",
    MILANESAS: "/milanesas.jpg",
    HAMBURGUESAS: "/hamburguesas.jpg",
    SANDWICHES: "/sandwiches.jpg",
    PICADAS: "/picada.jpg",
    ENSALADAS: "/ensaladas.jpg",
    FRITURAS: "/frituras.jpeg",
    BEBIDAS: "/bebidas.jpeg",
    "POSTRE Y CAFE": "/postreycafe.jpeg",
    CERVEZAS: "/subcategoria-bebidas/cervezas.png",
    VINOS: "/subcategoria-bebidas/vinos.png",
    GASEOSAS: "/subcategoria-bebidas/gaseosas.png",
    JARROS: "/subcategoria-bebidas/jarros.png",
    COCKTAILS: "/subcategoria-bebidas/cocktails.png",
    WHISKY: "/subcategoria-bebidas/whisky.png",
    MEDIDAS: "/subcategoria-bebidas/medidas.png",
    "MENÚ DEL DÍA": "/menu-del-dia.jpeg",
};

const categoryIcons: Record<string, React.ElementType> = {
    PARRILLA: Beef, PIZZAS: Pizza, HAMBURGUESAS: Hamburger, SANDWICHES: Sandwich,
    PICADAS: UtensilsCrossed, ENSALADAS: Salad, FRITURAS: UtensilsCrossed,
    BEBIDAS: Beer,
    CERVEZAS: Beer, VINOS: BottleWine, GASEOSAS: Milk, JARROS: CupSoda,
    COCKTAILS: Martini, WHISKY: GlassWater, MEDIDAS: Beaker,
    "POSTRE Y CAFE": CakeSlice,
};

/* ─── Autocomplete de dirección con Nominatim (OpenStreetMap, sin API key) ─── */
type NominatimResult = { place_id: number; display_name: string; lat: string; lon: string };

function AddressAutocomplete({
    value, onChange, onSelectCoords,
}: {
    value: string;
    onChange: (v: string) => void;
    onSelectCoords: (lat: number, lng: number) => void;
}) {
    const [query, setQuery] = useState(value);
    const [results, setResults] = useState<NominatimResult[]>([]);
    const [searching, setSearching] = useState(false);
    const [mapCoords, setMapCoords] = useState<{ lat: number; lng: number } | null>(null);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

    async function buscar(q: string) {
        if (q.trim().length < 3) { setResults([]); return; }
        setSearching(true);
        try {
            const r = await fetch(
                `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q + ", Calchaquí, Santa Fe, Argentina")}&format=json&limit=5&countrycodes=ar&addressdetails=1&viewbox=-60.38,-29.96,-60.22,-29.84&bounded=1`,
                { headers: { "Accept-Language": "es" } }
            );
            const data = await r.json();
            setResults(Array.isArray(data) ? data : []);
        } catch { }
        setSearching(false);
    }

    function handleInput(e: React.ChangeEvent<HTMLInputElement>) {
        const v = e.target.value;
        setQuery(v);
        onChange(v);
        setMapCoords(null);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => buscar(v), 600);
    }

    function handleSelect(r: NominatimResult) {
        const lat = parseFloat(r.lat);
        const lng = parseFloat(r.lon);
        const clean = r.display_name.split(",").slice(0, 2).join(",").trim();
        setQuery(clean);
        onChange(clean);
        setResults([]);
        setMapCoords({ lat, lng });
        onSelectCoords(lat, lng);
    }

    return (
        <div className="relative">
            <input
                type="text"
                placeholder="Ingresá tu calle y número"
                value={query}
                onChange={handleInput}
                onFocus={(e) => setTimeout(() => e.target.scrollIntoView({ behavior: "smooth", block: "center" }), 350)}
                style={{ fontSize: "16px" }}
                className="w-full border border-gray-300 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-red-400"
            />
            {searching && <p className="text-xs text-gray-400 mt-1 pl-1">Buscando...</p>}
            {results.length > 0 && !searching && (
                <ul className="absolute z-50 w-full bg-white border border-gray-200 rounded-xl shadow-lg mt-1 max-h-48 overflow-y-auto">
                    {results.map((r) => (
                        <li key={r.place_id} onClick={() => handleSelect(r)}
                            className="px-3 py-2.5 text-sm hover:bg-gray-50 cursor-pointer border-b border-gray-100 last:border-b-0">
                            {r.display_name}
                        </li>
                    ))}
                </ul>
            )}
            {mapCoords && (
                <div className="mt-2 rounded-xl overflow-hidden border border-gray-200">
                    <iframe
                        title="Ubicación de entrega"
                        src={`https://www.openstreetmap.org/export/embed.html?bbox=${mapCoords.lng - 0.003}%2C${mapCoords.lat - 0.002}%2C${mapCoords.lng + 0.003}%2C${mapCoords.lat + 0.002}&layer=mapnik&marker=${mapCoords.lat}%2C${mapCoords.lng}`}
                        style={{ width: "100%", height: "140px", border: 0 }}
                        loading="lazy"
                    />
                </div>
            )}
        </div>
    );
}

/* ─── CartDrawer — componente de nivel superior para evitar remount al tipear ─── */
interface CartDrawerProps {
    cartLines: CartLine[];
    menu: MenuItem[];
    tipoEntrega: string;
    setTipoEntrega: (v: string) => void;
    direcciones: string[];
    direccionEnvio: string;
    setDireccionEnvio: (v: string) => void;
    usarOtraDireccion: boolean;
    setUsarOtraDireccion: (v: boolean) => void;
    onEliminarDireccion: (d: string) => void;
    horarioPreferido: string;
    setHorarioPreferido: (v: string) => void;
    onSetNota: (lineId: string, nota: string) => void;
    onSetCarnes: (lineId: string, carnes: number) => void;
    onSelectCoords: (lat: number, lng: number) => void;
    enviando: boolean;
    total: number;
    costoEnvio: number;
    deliveryActivo: boolean;
    metodoPago: string;
    setMetodoPago: (v: string) => void;
    onClose: () => void;
    onVaciar: () => void;
    onEliminarLinea: (lineId: string) => void;
    onEnviar: () => void;
}

function CartDrawer({
    cartLines, menu, tipoEntrega, setTipoEntrega,
    direcciones, direccionEnvio, setDireccionEnvio,
    usarOtraDireccion, setUsarOtraDireccion, onEliminarDireccion,
    horarioPreferido, setHorarioPreferido,
    onSetNota, onSetCarnes, onSelectCoords,
    enviando, total, costoEnvio, deliveryActivo, metodoPago, setMetodoPago,
    onClose, onVaciar, onEliminarLinea, onEnviar,
}: CartDrawerProps) {
    const totalFinal = total + (tipoEntrega === "envio" ? costoEnvio : 0);
    return (
        <motion.div
            className="fixed inset-0 z-[9999] bg-black/40 backdrop-blur-sm flex flex-col justify-end"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={onClose}
        >
            <motion.div
                initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
                transition={{ type: "spring", damping: 25 }}
                onClick={(e) => e.stopPropagation()}
                className="relative bg-white rounded-t-3xl max-h-[85dvh] overflow-y-auto p-6 pb-[calc(env(safe-area-inset-bottom)+1.5rem)]"
            >
                <h3 className="text-2xl font-extrabold mb-4 text-black">Tu pedido</h3>
                <div className="space-y-3">
                    {cartLines.map((line) => {
                        const producto = menu.find((m) => m._id === line.menuItemId);
                        if (!producto) return null;
                        const opcKeys = Object.keys(line.opcionesSeleccionadas);
                        return (
                            <div key={line.lineId} className="border-b pb-3">
                                <div className="flex justify-between items-start">
                                    <div className="flex-1 min-w-0">
                                        <p className="font-semibold text-black">{producto.nombre}</p>
                                        {opcKeys.length > 0 && (
                                            <div className="flex flex-wrap gap-1 mt-0.5">
                                                {opcKeys.map(titulo => (
                                                    <span key={titulo} className="text-xs bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full font-medium">
                                                        {line.opcionesSeleccionadas[titulo]}
                                                    </span>
                                                ))}
                                            </div>
                                        )}
                                                        {(() => {
                                            const extraCarnes = producto.categoria === "HAMBURGUESAS" && line.carnes !== undefined
                                                ? Math.max(0, line.carnes - defaultCarnes(producto)) * PRECIO_CARNE_EXTRA * line.cantidad
                                                : 0;
                                            const lineTotal = producto.precio * line.cantidad + extraCarnes;
                                            return (
                                                <p className="text-sm text-gray-500 mt-0.5">
                                                    ×{line.cantidad} — ${formatPrice(lineTotal)}
                                                </p>
                                            );
                                        })()}
                                    </div>
                                    <button onClick={() => onEliminarLinea(line.lineId)} className="text-red-500 hover:text-red-700 p-1 shrink-0">
                                        <X size={18} />
                                    </button>
                                </div>
                                {producto.categoria === "HAMBURGUESAS" && (
                                    <div className="mt-2 flex items-center gap-3">
                                        <span className="text-xs font-semibold text-gray-600">🥩 Carnes:</span>
                                        <div className="flex items-center border border-gray-200 rounded-lg overflow-hidden">
                                            <button
                                                onClick={() => onSetCarnes(line.lineId, Math.max(1, (line.carnes ?? 1) - 1))}
                                                className="w-8 h-8 flex items-center justify-center text-red-500 font-bold hover:bg-gray-100 transition text-lg">−</button>
                                            <span className="w-6 text-center text-sm font-black text-gray-900">{line.carnes ?? 1}</span>
                                            <button
                                                onClick={() => onSetCarnes(line.lineId, Math.min(10, (line.carnes ?? 1) + 1))}
                                                className="w-8 h-8 flex items-center justify-center text-red-500 font-bold hover:bg-gray-100 transition text-lg">+</button>
                                        </div>
                                        {(() => {
                                            const extra = Math.max(0, (line.carnes ?? 1) - defaultCarnes(producto));
                                            return extra > 0
                                                ? <span className="text-xs font-semibold text-red-500">+${formatPrice(extra * PRECIO_CARNE_EXTRA)} carne{extra > 1 ? "s" : ""} extra</span>
                                                : <span className="text-xs text-gray-400">+${formatPrice(PRECIO_CARNE_EXTRA)} c/extra</span>;
                                        })()}
                                    </div>
                                )}
                                <input
                                    type="text"
                                    placeholder="Observación para este producto"
                                    value={line.nota}
                                    onChange={(e) => onSetNota(line.lineId, e.target.value)}
                                    style={{ fontSize: "16px" }}
                                    className="mt-1.5 w-full border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-red-400 bg-gray-50"
                                />
                            </div>
                        );
                    })}
                </div>

                <div className="mt-5 space-y-3">
                    <div className="flex gap-3">
                        <button onClick={() => setTipoEntrega("retira")}
                            className={`flex-1 py-2 rounded-xl font-semibold text-sm border transition ${tipoEntrega === "retira" ? "bg-red-600 text-white border-red-600" : "bg-white text-gray-700 border-gray-300"}`}>
                            Retira en el bar
                        </button>
                        {deliveryActivo && (
                            <button onClick={() => setTipoEntrega("envio")}
                                className={`flex-1 py-2 rounded-xl font-semibold text-sm border transition ${tipoEntrega === "envio" ? "bg-red-600 text-white border-red-600" : "bg-white text-gray-700 border-gray-300"}`}>
                                Envío a domicilio
                            </button>
                        )}
                        {!deliveryActivo && (
                            <div className="flex-1 py-2 rounded-xl font-semibold text-sm border border-gray-200 bg-gray-50 text-gray-400 text-center">
                                Delivery no disponible
                            </div>
                        )}
                    </div>

                    {tipoEntrega === "envio" && (
                        <div className="space-y-2">
                            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Dirección de entrega</p>

                            {direcciones.map((d) => (
                                <div key={d} className="flex items-center gap-2">
                                    <label className="flex items-center gap-2 text-sm flex-1 cursor-pointer min-w-0">
                                        <input
                                            type="radio"
                                            checked={!usarOtraDireccion && direccionEnvio === d}
                                            onChange={() => { setUsarOtraDireccion(false); setDireccionEnvio(d); }}
                                        />
                                        <span className="truncate">{d}</span>
                                    </label>
                                    <button
                                        onClick={() => onEliminarDireccion(d)}
                                        className="shrink-0 text-gray-300 hover:text-red-500 transition p-0.5"
                                        title="Eliminar dirección"
                                    >
                                        <X size={14} />
                                    </button>
                                </div>
                            ))}

                            <label className="flex items-center gap-2 text-sm cursor-pointer">
                                <input
                                    type="radio"
                                    checked={usarOtraDireccion}
                                    onChange={() => { setUsarOtraDireccion(true); setDireccionEnvio(""); }}
                                />
                                <span className="text-gray-500">Ingresar otra dirección...</span>
                            </label>

                            {(usarOtraDireccion || direcciones.length === 0) && (
                                <AddressAutocomplete
                                    value={direccionEnvio}
                                    onChange={setDireccionEnvio}
                                    onSelectCoords={onSelectCoords}
                                />
                            )}
                        </div>
                    )}
                </div>


                <div className="mt-3">
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">
                        Horario preferido <span className="text-red-500">*</span>
                    </label>
                    <select
                        value={horarioPreferido}
                        onChange={(e) => setHorarioPreferido(e.target.value)}
                        style={{ fontSize: "16px" }}
                        className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-400 bg-white"
                    >
                        <option value="">Seleccionar...</option>
                        <option value="20:30">20:30</option>
                        <option value="21:00">21:00</option>
                        <option value="21:30">21:30</option>
                        <option value="22:00">22:00</option>
                        <option value="22:30">22:30</option>
                        <option value="Apenas esté listo">Apenas esté listo</option>
                    </select>
                </div>

                {tipoEntrega === "envio" && costoEnvio > 0 && (
                    <div className="mt-4 space-y-1 border-t border-gray-100 pt-3">
                        <div className="flex justify-between text-sm text-gray-600">
                            <span>Subtotal</span>
                            <span>${formatPrice(total)}</span>
                        </div>
                        <div className="flex justify-between text-sm text-gray-600">
                            <span>Costo de envío</span>
                            <span>${formatPrice(costoEnvio)}</span>
                        </div>
                        <div className="flex justify-between text-base font-bold text-black">
                            <span>Total</span>
                            <span>${formatPrice(totalFinal)}</span>
                        </div>
                    </div>
                )}

                {/* Método de pago preferido */}
                <div className="mt-4">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">¿Cómo vas a pagar?</p>
                    {/* Fila 1: Efectivo + Mercado Pago */}
                    <div className="grid grid-cols-2 gap-2">
                        {/* Efectivo */}
                        <button onClick={() => setMetodoPago("efectivo")}
                            className={`relative py-4 rounded-xl border-2 transition flex flex-col items-center justify-center gap-1.5 ${metodoPago === "efectivo" ? "border-emerald-500 bg-emerald-50" : "border-gray-200 bg-white"}`}>
                            {metodoPago === "efectivo" && (
                                <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center">
                                    <svg viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="2 6 5 9 10 3"/></svg>
                                </span>
                            )}
                            <span className="text-2xl">💵</span>
                            <span className="text-xs font-bold text-emerald-600">Efectivo</span>
                        </button>
                        {/* Mercado Pago */}
                        {MERCADOPAGO_ACTIVO ? (
                            <button onClick={() => setMetodoPago("mercadopago")}
                                className={`relative py-3 rounded-xl border-2 transition flex flex-col items-center justify-center gap-1 ${metodoPago === "mercadopago" ? "border-[#009EE3] bg-sky-50" : "border-gray-200 bg-white"}`}>
                                {metodoPago === "mercadopago" && (
                                    <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center">
                                        <svg viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="2 6 5 9 10 3"/></svg>
                                    </span>
                                )}
                                <img src="/MP_RGB_HANDSHAKE_color_horizontal.svg" className="h-10 max-w-[130px]" alt="Mercado Pago" />
                            </button>
                        ) : <div />}
                    </div>
                    {/* Fila 2: Transferencia — ancho completo, más grande */}
                    <button
                        onClick={async () => {
                            await swalBase.fire({
                                icon: "info",
                                title: "Pago por transferencia",
                                html: `<p class="text-gray-600 text-sm">Seleccioná esta opción si no tenés Mercado Pago.<br/>Recordá transferir al alias <strong>morgan.bar</strong> antes de retirar el pedido.</p>`,
                                confirmButtonText: "Entendido",
                            });
                            setMetodoPago("transferencia");
                        }}
                        className={`relative w-full mt-2 py-4 rounded-xl border-2 transition flex items-center justify-center gap-3 ${metodoPago === "transferencia" ? "border-blue-500 bg-blue-50" : "border-gray-200 bg-white"}`}>
                        {metodoPago === "transferencia" && (
                            <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-blue-500 flex items-center justify-center">
                                <svg viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="2 6 5 9 10 3"/></svg>
                            </span>
                        )}
                        <span className="text-2xl">🏦</span>
                        <div className="flex flex-col items-start">
                            <span className="text-sm font-bold text-blue-600">Transferencia</span>
                            <span className="text-xs text-blue-400 font-medium">Alias: morgan.bar</span>
                        </div>
                    </button>
                </div>

                <div className="flex gap-3 mt-4">
                    <button
                        onClick={onVaciar}
                        className="flex items-center gap-1 px-4 py-2 rounded-xl border border-gray-300 text-gray-600 text-sm font-semibold hover:bg-gray-50 transition"
                    >
                        <Trash2 size={16} />
                    </button>
                    <button
                        onClick={onEnviar}
                        disabled={enviando}
                        className="flex-1 bg-red-600 hover:bg-red-700 text-white py-3 rounded-xl font-bold text-base disabled:opacity-50 transition"
                    >
                        {enviando ? "Procesando..." : `Confirmar pedido · $${formatPrice(totalFinal)}`}
                    </button>
                </div>
            </motion.div>
        </motion.div>
    );
}

const MERCADOPAGO_ACTIVO = true;

const CART_DRAFT_KEY = "cliente_cart_draft_v2";

function newLineId() {
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function defaultCarnes(item: MenuItem): number {
    const txt = `${item.nombre} ${item.descripcion ?? ""}`.toLowerCase();
    if (txt.includes("triple")) return 3;
    if (txt.includes("doble")) return 2;
    return 1;
}

/* ─── Página principal ─────────────────────────────────────────── */
export default function PedidosClientePage() {
    const categoryConfigMap = useCategoryConfigs();
    const [menu, setMenu] = useState<MenuItem[]>([]);
    const [activo, setActivo] = useState(false);
    const [cartLines, setCartLines] = useState<CartLine[]>(() => {
        try {
            const saved = localStorage.getItem(CART_DRAFT_KEY);
            return saved ? JSON.parse(saved) : [];
        } catch { return []; }
    });
    const [tipoEntrega, setTipoEntrega] = useState("retira");
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [cargandoConfig, setCargandoConfig] = useState(true);
    const [direccionPrincipal, setDireccionPrincipal] = useState<string>("");
    const [direcciones, setDirecciones] = useState<string[]>([]);
    const [direccionEnvio, setDireccionEnvio] = useState<string>("");
    const [usarOtraDireccion, setUsarOtraDireccion] = useState(false);
    const [categoriaSeleccionada, setCategoriaSeleccionada] = useState<string | null>(null);
    const [enviando, setEnviando] = useState(false);
    const [horarioPreferido, setHorarioPreferido] = useState("");
    const [mapLat, setMapLat] = useState<number | null>(null);
    const [mapLng, setMapLng] = useState<number | null>(null);
    const [telefono, setTelefono] = useState<string>("");
    const [costoEnvio, setCostoEnvio] = useState<number>(0);
    const [deliveryActivo, setDeliveryActivo] = useState(true);
    const [metodoPago, setMetodoPago] = useState<string>("efectivo");
    const [opcionModal, setOpcionModal] = useState<{ item: MenuItem; seleccion: Record<string, string> } | null>(null);
    const router = useRouter();

    // Manejo de regreso desde Mercado Pago

    useEffect(() => {
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
        if (categoriaSeleccionada) {
            window.history.pushState({ cat: categoriaSeleccionada }, "");
        }
    }, [categoriaSeleccionada]);

    useEffect(() => {
        const handlePop = () => {
            if (categoriaSeleccionada) setCategoriaSeleccionada(null);
        };
        window.addEventListener("popstate", handlePop);
        return () => window.removeEventListener("popstate", handlePop);
    }, [categoriaSeleccionada]);

    useEffect(() => {
        try {
            if (cartLines.length > 0) {
                localStorage.setItem(CART_DRAFT_KEY, JSON.stringify(cartLines));
            } else {
                localStorage.removeItem(CART_DRAFT_KEY);
            }
        } catch {}
    }, [cartLines]);

    useEffect(() => {
        (async () => {
            try {
                const res = await fetch("/api/cliente/perfil", { cache: "no-store" });
                const data = await res.json();
                if (res.ok) {
                    if (data?.direccion) {
                        setDireccionPrincipal(data.direccion);
                        setDireccionEnvio(data.direccion);
                    }
                    if (data?.direcciones?.length) {
                        setDirecciones(data.direcciones);
                        // Si hay direcciones guardadas, la última usada ya está pre-seleccionada
                        setUsarOtraDireccion(false);
                    }
                    if (data?.telefono) setTelefono(data.telefono);
                }
            } catch (err) {
                console.error("Error cargando perfil del usuario:", err);
            }
        })();
    }, []);

    useEffect(() => {
        fetch("/api/config/envio", { cache: "no-store" })
            .then((r) => r.json())
            .then((d) => setCostoEnvio(d.costoEnvio ?? 0))
            .catch(() => {});
        fetch("/api/config/delivery", { cache: "no-store" })
            .then((r) => r.json())
            .then((d) => {
                setDeliveryActivo(d.activo ?? true);
                // Si delivery está desactivado, forzar retira
                if (!d.activo) setTipoEntrega("retira");
            })
            .catch(() => {});
    }, []);

    useEffect(() => {
        (async () => {
            try {
                const [cfg, cajaStatus] = await Promise.all([
                    fetch("/api/config/pedidos", { cache: "no-store" }).then((r) => r.json()),
                    fetch("/api/caja/status", { credentials: "include" }).then((r) => r.json()).catch(() => ({ abierta: true })),
                ]);
                const habilitado = !!cfg.activo && !!cajaStatus.abierta;
                setActivo(habilitado);
                if (habilitado) {
                    // Traemos todos los items (incluso los deshabilitados para pedidos) para
                    // poder mostrarlos como "Agotado" en vez de hacerlos desaparecer sin aviso.
                    const data = await fetch("/api/menu").then(r => r.json());
                    setMenu(data);
                }
            } catch (error) {
                console.error("Error cargando configuración de pedidos:", error);
            } finally {
                setCargandoConfig(false);
            }
        })();
    }, []);

    useEffect(() => {
        if (!cargandoConfig && !activo) {
            swalBase.fire({
                icon: "info",
                title: "El bar no está tomando pedidos en este momento",
                confirmButtonText: "Entendido",
            }).then(() => router.replace("/"));
        }
    }, [activo, cargandoConfig, router]);

    async function pedirTelefono(): Promise<boolean> {
        const { value, isConfirmed } = await swalBase.fire({
            title: "📱 Número de WhatsApp",
            html: '<p class="text-sm text-gray-500 mb-1">Lo necesitamos para confirmarte el pedido.</p>',
            input: "text",
            inputPlaceholder: "Ej: 3492123456",
            inputAttributes: { inputmode: "numeric", pattern: "[0-9]*", autocomplete: "tel" },
            showCancelButton: true,
            confirmButtonText: "Guardar y continuar",
            cancelButtonText: "Cancelar",
            inputValidator: (v) => {
                if (!v) return "Ingresá tu número";
                if (!/^\d+$/.test(v)) return "Solo se permiten números";
                if (v.length < 8) return "El número es muy corto";
                if (v.length > 10) return "El número no puede tener más de 10 dígitos";
            },
        });

        if (!isConfirmed || !value) return false;

        await fetch("/api/cliente/telefono", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ telefono: value }),
        });
        setTelefono(value);
        return true;
    }

    // ── Helpers del carrito ──────────────────────────────────────────────────
    function getCartCount(menuItemId: string) {
        return cartLines.filter(l => l.menuItemId === menuItemId).reduce((sum, l) => sum + l.cantidad, 0);
    }

    function addSimple(menuItemId: string) {
        const item = menu.find(m => m._id === menuItemId);
        const esHamburguesa = item?.categoria === "HAMBURGUESAS";
        setCartLines(prev => {
            if (esHamburguesa) {
                // Hamburguesas: siempre nueva línea, con carnes por defecto
                return [...prev, { lineId: newLineId(), menuItemId, cantidad: 1, nota: "", opcionesSeleccionadas: {}, carnes: item ? defaultCarnes(item) : 1 }];
            }
            const idx = prev.findIndex(l => l.menuItemId === menuItemId && Object.keys(l.opcionesSeleccionadas).length === 0);
            if (idx >= 0) {
                const next = [...prev];
                next[idx] = { ...next[idx], cantidad: next[idx].cantidad + 1 };
                return next;
            }
            return [...prev, { lineId: newLineId(), menuItemId, cantidad: 1, nota: "", opcionesSeleccionadas: {} }];
        });
    }

    function removeSimple(menuItemId: string) {
        setCartLines(prev => {
            let idx = -1;
            for (let i = prev.length - 1; i >= 0; i--) { if (prev[i].menuItemId === menuItemId) { idx = i; break; } }
            if (idx < 0) return prev;
            const line = prev[idx];
            if (line.cantidad > 1) {
                const next = [...prev];
                next[idx] = { ...next[idx], cantidad: line.cantidad - 1 };
                return next;
            }
            return prev.filter((_, i) => i !== idx);
        });
    }

    function addWithOpciones(item: MenuItem, seleccion: Record<string, string>) {
        const carnes = item.categoria === "HAMBURGUESAS" ? defaultCarnes(item) : undefined;
        setCartLines(prev => [
            ...prev,
            { lineId: newLineId(), menuItemId: item._id, cantidad: 1, nota: "", opcionesSeleccionadas: seleccion, carnes },
        ]);
    }

    function setCarnes(lineId: string, carnes: number) {
        setCartLines(prev => prev.map(l => l.lineId === lineId ? { ...l, carnes } : l));
    }

    function eliminarLinea(lineId: string) {
        setCartLines(prev => prev.filter(l => l.lineId !== lineId));
    }

    function setNota(lineId: string, nota: string) {
        setCartLines(prev => prev.map(l => l.lineId === lineId ? { ...l, nota } : l));
    }

    async function eliminarDireccion(texto: string) {
        setDirecciones(prev => prev.filter(d => d !== texto));
        if (direccionEnvio === texto) {
            const resto = direcciones.filter(d => d !== texto);
            if (resto.length > 0) {
                setDireccionEnvio(resto[0]);
                setUsarOtraDireccion(false);
            } else {
                setDireccionEnvio("");
                setUsarOtraDireccion(true);
            }
        }
        await fetch("/api/cliente/direcciones", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ texto }),
        });
    }

    function abrirOpcionModal(item: MenuItem) {
        const seleccion: Record<string, string> = {};
        (item.opciones || []).forEach(op => { seleccion[op.titulo] = ""; });
        setOpcionModal({ item, seleccion });
    }

    async function enviarPedido() {
        const seleccion = cartLines
            .filter(l => l.cantidad > 0)
            .map(l => {
                const item = menu.find(m => m._id === l.menuItemId);
                let nota = l.nota.trim();
                if (item?.categoria === "HAMBURGUESAS" && l.carnes !== undefined) {
                    const carnesTxt = `${l.carnes} ${l.carnes === 1 ? "carne" : "carnes"}`;
                    nota = nota ? `${carnesTxt} · ${nota}` : carnesTxt;
                }
                return {
                    menuItemId: l.menuItemId,
                    cantidad: l.cantidad,
                    nota: nota || undefined,
                    opcionesSeleccionadas: Object.keys(l.opcionesSeleccionadas).length > 0 ? l.opcionesSeleccionadas : undefined,
                };
            });

        if (seleccion.length === 0)
            return swalBase.fire("⚠️", "Seleccioná al menos un ítem", "warning");
        if (tipoEntrega === "envio" && !(direccionEnvio || direccionPrincipal))
            return swalBase.fire("⚠️", "Ingresá una dirección de envío", "warning");
        if (!horarioPreferido)
            return swalBase.fire("⚠️", "Seleccioná un horario preferido", "warning");

        // Doble confirmación
        const totalFinalConfirm = total + (tipoEntrega === "envio" ? costoEnvio : 0);
        const { isConfirmed } = await swalBase.fire({
            title: "¿Confirmás el pedido?",
            html: `<p class="text-gray-600 text-sm">Total: <strong>$${formatPrice(totalFinalConfirm)}</strong>${tipoEntrega === "envio" ? " · Con envío a domicilio" : " · Retirás en el bar"}</p>${MERCADOPAGO_ACTIVO && metodoPago === "mercadopago" ? '<p class="text-blue-600 text-sm font-semibold mt-1">💳 Vas a pagar con Mercado Pago</p>' : metodoPago === "transferencia" ? '<p class="text-blue-600 text-sm font-semibold mt-1">🏦 Recordá transferir al alias <strong>morgan.bar</strong></p>' : ""}`,
            icon: "question",
            showCancelButton: true,
            confirmButtonText: MERCADOPAGO_ACTIVO && metodoPago === "mercadopago" ? "Ir a pagar" : "Sí, confirmar",
            cancelButtonText: "Revisar",
        });
        if (!isConfirmed) return;

        // Verificar teléfono
        const telLimpio = telefono.replace(/\D/g, "");
        if (!telLimpio || telLimpio.length < 8) {
            const ok = await pedirTelefono();
            if (!ok) return;
        }

        try {
            setEnviando(true);
            const res = await fetch("/api/pedidos", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    items: seleccion,
                    tipoEntrega,
                    direccion: tipoEntrega === "envio" ? direccionEnvio || direccionPrincipal || "" : undefined,
                    lat: tipoEntrega === "envio" && mapLat ? mapLat : undefined,
                    lng: tipoEntrega === "envio" && mapLng ? mapLng : undefined,
                    horarioPreferido: horarioPreferido.trim() || undefined,
                    metodoPago: MERCADOPAGO_ACTIVO && metodoPago === "mercadopago" ? "mercadopago" : (metodoPago || undefined),
                    cargoExtraCarnes: cartLines.reduce((acc, line) => {
                        const item = menu.find(m => m._id === line.menuItemId);
                        if (item?.categoria !== "HAMBURGUESAS" || line.carnes === undefined) return acc;
                        return acc + Math.max(0, line.carnes - defaultCarnes(item)) * PRECIO_CARNE_EXTRA * line.cantidad;
                    }, 0),
                }),
            });

            if (res.ok) {
                const data = await res.json();

                if (MERCADOPAGO_ACTIVO && metodoPago === "mercadopago") {
                    const prefRes = await fetch("/api/pagos/mp/preference", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ pedidoId: data.pedido._id }),
                    });
                    const prefData = await prefRes.json();
                    if (prefRes.ok && prefData.init_point) {
                        setCartLines([]);
                        try { localStorage.removeItem(CART_DRAFT_KEY); } catch {}
                        window.location.href = prefData.init_point;
                        return;
                    }
                    await swalBase.fire("❌", "No se pudo generar el link de pago. Tu pedido fue creado igualmente.", "error");
                    return;
                }

                setDrawerOpen(false);
                await swalBase.fire({ icon: "success", title: "Pedido enviado correctamente", timer: 2000, showConfirmButton: false });
                setCartLines([]);
                setHorarioPreferido("");
                setMapLat(null);
                setMapLng(null);

                // Guardar dirección usada si es nueva
                if (tipoEntrega === "envio") {
                    const addr = (direccionEnvio || direccionPrincipal).trim();
                    if (addr && !direcciones.includes(addr)) {
                        setDirecciones(prev => [...prev, addr]);
                        fetch("/api/cliente/direcciones", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ texto: addr }),
                        });
                    }
                    // Actualizar última usada en estado
                    if (addr) setDireccionPrincipal(addr);
                }
            } else {
                swalBase.fire("❌", "Error al enviar el pedido", "error");
            }
        } catch {
            swalBase.fire("❌", "Error de conexión", "error");
        } finally {
            setEnviando(false);
        }
    }

    const vaciarCarrito = () => {
        setCartLines([]);
        setDrawerOpen(false);
    };

    const totalItems = cartLines.reduce((sum, l) => sum + l.cantidad, 0);
    const total = cartLines.reduce((acc, line) => {
        const item = menu.find(m => m._id === line.menuItemId);
        const base = (item?.precio ?? 0) * line.cantidad;
        const extraCarnes = item?.categoria === "HAMBURGUESAS" && line.carnes !== undefined
            ? Math.max(0, line.carnes - defaultCarnes(item)) * PRECIO_CARNE_EXTRA * line.cantidad
            : 0;
        return acc + base + extraCarnes;
    }, 0);
    const totalFinal = total + (tipoEntrega === "envio" ? costoEnvio : 0);

    if (cargandoConfig) return <div className="flex justify-center items-center py-12"><Loader size={40} /></div>;

    if (!activo) {
        return (
            <div className="flex flex-col items-center justify-center py-20 text-center">
                <UtensilsCrossed size={50} className="mb-4 text-red-600" />
                <h2 className="text-xl font-semibold mb-2 text-black">El bar está cerrado</h2>
                <p className="text-gray-500">Los pedidos online están disponibles cuando el bar está abierto. ¡Volvé pronto!</p>
            </div>
        );
    }

    const catDbImage = (cat: string) => menu.find((i) => i.categoria === cat && i.imagen)?.imagen ?? null;
    const getImage = (cat: string) => {
        const cfg = categoryConfigMap[cat];
        return cfg?.imageUrl || categoryImages[cat] || catDbImage(cat);
    };
    const getPosition = (cat: string) => categoryConfigMap[cat]?.imagePosition || "50% 50%";

    const itemInCat = (i: MenuItem, cat: string) => i.categoria === cat || (i.categoriasExtra ?? []).includes(cat);
    const categoriasNavegacion = [
        ...(menu.some(i => i.categoria === "MENÚ DEL DÍA") ? ["MENÚ DEL DÍA"] : []),
        ...MAIN_ORDER.filter(cat => {
            if (cat === "BEBIDAS") return BEBIDAS_CATS.some(bc => menu.some(i => itemInCat(i, bc)));
            return menu.some(i => itemInCat(i, cat));
        }),
    ];

    const cartDrawerProps: CartDrawerProps = {
        cartLines, menu, tipoEntrega, setTipoEntrega,
        direcciones, direccionEnvio, setDireccionEnvio,
        usarOtraDireccion, setUsarOtraDireccion,
        onEliminarDireccion: eliminarDireccion,
        horarioPreferido, setHorarioPreferido,
        onSetNota: setNota,
        onSetCarnes: setCarnes,
        onSelectCoords: (lat, lng) => { setMapLat(lat); setMapLng(lng); },
        enviando, total, costoEnvio, deliveryActivo,
        metodoPago, setMetodoPago,
        onClose: () => setDrawerOpen(false),
        onVaciar: vaciarCarrito,
        onEliminarLinea: eliminarLinea,
        onEnviar: enviarPedido,
    };

    function CartButton() {
        return (
            <AnimatePresence>
                {totalItems > 0 && (
                    <div className="fixed bottom-32 right-5 z-[9999]">
                        <motion.button
                            layout
                            initial={{ opacity: 0, scale: 1.4 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }}
                            transition={{ type: "spring", stiffness: 300, damping: 22 }}
                            onClick={() => setDrawerOpen(true)}
                            className="relative px-6 py-3 bg-gradient-to-r from-red-600 to-rose-600 text-white rounded-full shadow-[0_0_25px_rgba(239,68,68,0.6)] flex items-center gap-3 font-bold text-lg active:scale-95 border border-white/10"
                        >
                            <div className="relative flex items-center justify-center">
                                <ShoppingCart size={28} strokeWidth={2.4} />
                                <motion.span key={totalItems} initial={{ scale: 0 }} animate={{ scale: 1 }}
                                    className="absolute -top-2 -right-2 bg-white text-red-600 text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center shadow">
                                    {totalItems}
                                </motion.span>
                            </div>
                            <span className="font-extrabold">${formatPrice(totalFinal)}</span>
                        </motion.button>
                    </div>
                )}
            </AnimatePresence>
        );
    }

    function CategoryCard({ cat, idx, onClick }: { cat: string; idx: number; onClick: () => void }) {
        const bg = getImage(cat);
        const pos = getPosition(cat);
        const isSpecial = cat === "MENÚ DEL DÍA";
        const count = cat === "BEBIDAS"
            ? menu.filter(i => BEBIDAS_CATS.includes(i.categoria)).length
            : menu.filter(i => itemInCat(i, cat)).length;
        return (
            <motion.button onClick={onClick} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.04 }}
                className={`relative w-full rounded-2xl overflow-hidden shadow-md active:scale-[0.97] transition-transform ${isSpecial ? "col-span-2 h-56" : "h-36"}`}>
                {bg ? <MenuImg src={bg} alt={cat} className="absolute inset-0 w-full h-full object-cover" style={{ objectPosition: pos }} /> : <div className={`absolute inset-0 ${isSpecial ? "bg-gradient-to-br from-amber-400 to-amber-600" : "bg-gradient-to-br from-gray-800 to-gray-600"}`} />}
                <div className={`absolute inset-0 bg-gradient-to-t ${isSpecial ? "from-black/75 via-black/10 to-transparent" : "from-black/85 via-black/30 to-black/10"}`} />
                {isSpecial && <span className="absolute top-3 left-3 bg-white/90 text-amber-700 text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full">Hoy</span>}
                <div className="absolute bottom-3 left-0 right-0 px-2 text-center">
                    <p className="text-white font-black text-sm tracking-tight leading-tight">{cat}</p>
                    <p className="text-white/60 text-[11px] font-medium mt-0.5">{count} {count === 1 ? "producto" : "productos"}</p>
                </div>
            </motion.button>
        );
    }

    /* ── Vista de categorías principales ── */
    if (!categoriaSeleccionada) {
        return (
            <div className="bg-white min-h-screen pb-20">
                <div className="bg-white border-b border-gray-100 px-4 pt-4 pb-3">
                    <div>
                        <h1 className="text-2xl font-black text-gray-900">Realizar Pedido</h1>
                        <p className="text-xs text-gray-400 mt-0.5">Elegí una categoría para comenzar</p>
                    </div>
                </div>
                <div className="px-4 pt-4 grid grid-cols-2 gap-3">
                    {categoriasNavegacion.map((cat, idx) => (
                        <CategoryCard key={cat} cat={cat} idx={idx} onClick={() => setCategoriaSeleccionada(cat)} />
                    ))}
                </div>
                <Portal>
                    <CartButton />
                    <AnimatePresence>{drawerOpen && <CartDrawer {...cartDrawerProps} />}</AnimatePresence>
                </Portal>
            </div>
        );
    }

    /* ── Vista de subcategorías de Bebidas ── */
    if (categoriaSeleccionada === "BEBIDAS") {
        const subCats = BEBIDAS_CATS.filter(bc => menu.some(i => i.categoria === bc));
        return (
            <div className="bg-white min-h-screen pb-10">
                <div className="sticky top-0 z-10 bg-white shadow-sm">
                    <div className="px-4 py-3 flex items-center gap-3 border-b border-gray-100">
                        <button onClick={() => setCategoriaSeleccionada(null)} className="p-2 rounded-full hover:bg-gray-100 transition">
                            <ChevronLeft size={22} className="text-gray-800" />
                        </button>
                        <Beer size={18} className="text-red-600 shrink-0" />
                        <h1 className="font-black text-xl text-black tracking-tight flex-1">Bebidas</h1>
                        {totalItems > 0 && (
                            <button onClick={() => setDrawerOpen(true)} className="relative p-2">
                                <ShoppingCart size={24} className="text-gray-800" />
                                <span className="absolute -top-1 -right-1 bg-red-600 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">{totalItems}</span>
                            </button>
                        )}
                    </div>
                    <div className="px-4 py-2 flex gap-2 overflow-x-auto border-b border-gray-100" style={{ scrollbarWidth: "none" }}>
                        {categoriasNavegacion.map(cat => (
                            <button key={cat} onClick={() => setCategoriaSeleccionada(cat)}
                                className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-bold transition whitespace-nowrap ${cat === "BEBIDAS" ? "bg-black text-white" : "bg-gray-100 text-gray-700 active:bg-gray-200"}`}>
                                {cat}
                            </button>
                        ))}
                    </div>
                </div>
                <div className="px-5 py-5 grid grid-cols-2 gap-3">
                    {subCats.map((cat, idx) => (
                        <CategoryCard key={cat} cat={cat} idx={idx} onClick={() => setCategoriaSeleccionada(cat)} />
                    ))}
                </div>
                <Portal>
                    <CartButton />
                    <AnimatePresence>{drawerOpen && <CartDrawer {...cartDrawerProps} />}</AnimatePresence>
                </Portal>
            </div>
        );
    }

    /* ── Vista de ítems de categoría ── */
    const esBebida = BEBIDAS_CATS.includes(categoriaSeleccionada);
    const CatIcon = categoryIcons[categoriaSeleccionada] || UtensilsCrossed;
    let productos = menu
        .filter((i) => itemInCat(i, categoriaSeleccionada))
        .sort((a, b) => {
            const diff = ((a as any).order ?? 0) - ((b as any).order ?? 0);
            if (diff !== 0) return diff;
            if (categoriaSeleccionada === "PIZZAS") {
                const aH = a.nombre.trim().startsWith("1/2");
                const bH = b.nombre.trim().startsWith("1/2");
                return aH === bH ? 0 : aH ? 1 : -1;
            }
            return 0;
        });

    const subCatsBebidas = BEBIDAS_CATS.filter(bc => menu.some(i => i.categoria === bc));
    const stripCats = esBebida ? subCatsBebidas : categoriasNavegacion;

    return (
        <div className="bg-white min-h-screen">
            <div className="sticky top-0 z-10 bg-white shadow-sm">
                <div className="px-4 py-3 flex items-center gap-3 border-b border-gray-100">
                    <button onClick={() => setCategoriaSeleccionada(esBebida ? "BEBIDAS" : null)} className="p-2 rounded-full hover:bg-gray-100 transition">
                        <ChevronLeft size={22} className="text-gray-800" />
                    </button>
                    <CatIcon size={18} className="text-red-600 shrink-0" />
                    <h1 className="font-black text-xl text-black tracking-tight flex-1">{categoriaSeleccionada}</h1>
                    {totalItems > 0 && (
                        <button onClick={() => setDrawerOpen(true)} className="relative p-2">
                            <ShoppingCart size={24} className="text-gray-800" />
                            <span className="absolute -top-1 -right-1 bg-red-600 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">{totalItems}</span>
                        </button>
                    )}
                </div>
                <div className="px-4 py-2 flex gap-2 overflow-x-auto border-b border-gray-100" style={{ scrollbarWidth: "none" }}>
                    {stripCats.map(cat => (
                        <button key={cat} onClick={() => setCategoriaSeleccionada(cat)}
                            className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-bold transition whitespace-nowrap ${cat === categoriaSeleccionada ? "bg-black text-white" : "bg-gray-100 text-gray-700 active:bg-gray-200"}`}>
                            {cat}
                        </button>
                    ))}
                </div>
            </div>

            <AnimatePresence mode="wait">
                <motion.div key={categoriaSeleccionada} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.22 }}
                    className="px-5 py-5 pb-[160px]">
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                        {productos.map((item) => {
                            const count = getCartCount(item._id);
                            const tieneOpciones = (item.opciones || []).length > 0;
                            const agotado = item.activoCliente === false;
                            return (
                                <div key={item._id} className={`group bg-white rounded-2xl border border-gray-100 shadow-sm transition-all duration-300 flex flex-col overflow-hidden ${agotado ? "" : "hover:shadow-md"}`}>
                                    {item.imagen && (
                                        <div className="relative h-40 w-full overflow-hidden">
                                            <img src={item.imagen} alt={item.nombre} className={`h-full w-full object-cover transition-transform duration-500 ${agotado ? "grayscale opacity-60" : "group-hover:scale-105"}`} />
                                            <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
                                            {agotado && (
                                                <span className="absolute top-2 left-2 bg-gray-900 text-white text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded-full">
                                                    Agotado
                                                </span>
                                            )}
                                        </div>
                                    )}
                                    {agotado && (
                                        <p className="px-4 pt-3 text-xs font-black text-red-600 uppercase tracking-wide text-center">
                                            El bar no está haciendo este producto en este momento
                                        </p>
                                    )}
                                    <div className={`p-4 flex flex-col flex-1 justify-between ${agotado ? "opacity-50" : ""}`}>
                                        <div>
                                            <div className="flex items-center gap-2 mb-1">
                                                <p className="font-semibold text-base text-black leading-tight">{item.nombre}</p>
                                                {agotado && !item.imagen && (
                                                    <span className="shrink-0 bg-gray-900 text-white text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full">
                                                        Agotado
                                                    </span>
                                                )}
                                            </div>
                                            {item.descripcion && <p className="text-xs text-gray-500 mb-2 leading-snug">{item.descripcion}</p>}
                                            {tieneOpciones && (
                                                <p className="text-[10px] text-amber-600 font-semibold mb-1">
                                                    {item.opciones!.map(op => op.titulo).join(" · ")}
                                                </p>
                                            )}
                                            <span className="inline-block bg-red-50 text-red-600 font-extrabold text-sm px-3 py-1 rounded-full">
                                                ${formatPrice(item.precio)}
                                            </span>
                                        </div>
                                        {agotado ? (
                                            <p className="text-xs font-bold text-gray-400 mt-4 text-right">No disponible por ahora</p>
                                        ) : (
                                        <div className="flex justify-end mt-4">
                                            {tieneOpciones ? (
                                                <div className="flex items-center gap-2">
                                                    {count > 0 && (
                                                        <span className="text-sm font-bold text-black bg-gray-100 rounded-full px-2.5 py-1">×{count}</span>
                                                    )}
                                                    <button
                                                        onClick={() => abrirOpcionModal(item)}
                                                        className="h-11 px-5 bg-red-600 text-white text-xl font-bold rounded-xl flex items-center justify-center hover:bg-red-700 transition shadow-sm"
                                                    >
                                                        +
                                                    </button>
                                                </div>
                                            ) : (
                                                <div className="flex items-center border border-gray-200 rounded-xl overflow-hidden shadow-sm">
                                                    <button onClick={() => removeSimple(item._id)}
                                                        className="w-11 h-11 text-red-500 text-xl font-bold flex items-center justify-center hover:bg-gray-100 transition">−</button>
                                                    <span className="w-10 text-center text-lg font-semibold text-black">{count}</span>
                                                    <button onClick={() => addSimple(item._id)}
                                                        className="w-11 h-11 text-red-500 text-xl font-bold flex items-center justify-center hover:bg-gray-100 transition">+</button>
                                                </div>
                                            )}
                                        </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </motion.div>
            </AnimatePresence>

            <Portal>
                <CartButton />
                <AnimatePresence>{drawerOpen && <CartDrawer {...cartDrawerProps} />}</AnimatePresence>

                {/* ── Modal selección de opciones ── */}
                <AnimatePresence>
                    {opcionModal && (
                        <motion.div
                            className="fixed inset-0 z-[9999] bg-black/50 backdrop-blur-sm flex flex-col justify-end"
                            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                            onClick={() => setOpcionModal(null)}
                        >
                            <motion.div
                                initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
                                transition={{ type: "spring", damping: 25 }}
                                onClick={(e) => e.stopPropagation()}
                                className="bg-white rounded-t-3xl p-6 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] max-h-[80dvh] overflow-y-auto"
                            >
                                <div className="flex items-center justify-between mb-1">
                                    <h3 className="text-xl font-extrabold text-black">{opcionModal.item.nombre}</h3>
                                    <button onClick={() => setOpcionModal(null)} className="p-1 text-gray-400 hover:text-gray-700"><X size={22} /></button>
                                </div>
                                <p className="text-sm text-gray-500 mb-5">Elegí tus preferencias para este producto</p>

                                {opcionModal.item.opciones!.map((op) => {
                                    const validChoices = op.choices.filter(c => c.trim());
                                    if (validChoices.length === 0) return null;
                                    return (
                                        <div key={op.titulo} className="mb-5">
                                            <p className="text-sm font-black text-gray-700 uppercase tracking-wide mb-2">{op.titulo}</p>
                                            <div className="space-y-2">
                                                {validChoices.map((choice) => (
                                                    <button
                                                        key={choice}
                                                        onClick={() => setOpcionModal(prev => prev ? {
                                                            ...prev,
                                                            seleccion: { ...prev.seleccion, [op.titulo]: choice },
                                                        } : null)}
                                                        className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border-2 transition text-left ${opcionModal.seleccion[op.titulo] === choice ? "border-red-500 bg-red-50" : "border-gray-200 bg-white hover:border-gray-300"}`}
                                                    >
                                                        <span className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${opcionModal.seleccion[op.titulo] === choice ? "border-red-500 bg-red-500" : "border-gray-300"}`}>
                                                            {opcionModal.seleccion[op.titulo] === choice && <span className="w-2 h-2 rounded-full bg-white" />}
                                                        </span>
                                                        <span className={`font-semibold ${opcionModal.seleccion[op.titulo] === choice ? "text-red-700" : "text-gray-800"}`}>{choice}</span>
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    );
                                })}

                                <button
                                    onClick={() => {
                                        const opcionesValidas = (opcionModal.item.opciones || []).filter(op => op.choices.some(c => c.trim()));
                                        const todas = opcionesValidas.every(op => opcionModal.seleccion[op.titulo]);
                                        if (!todas) {
                                            swalBase.fire("⚠️", "Tenés que elegir todas las opciones antes de agregar.", "warning");
                                            return;
                                        }
                                        addWithOpciones(opcionModal.item, opcionModal.seleccion);
                                        setOpcionModal(null);
                                    }}
                                    className="w-full bg-red-600 hover:bg-red-700 text-white py-3.5 rounded-xl font-bold text-base transition mt-2"
                                >
                                    Agregar al pedido
                                </button>
                            </motion.div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </Portal>
        </div>
    );
}

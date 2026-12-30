"use client";
import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/context/auth-context";
import { useRouter } from "next/navigation";
import { Clock, Trash2, Pencil, Check, X, ChevronLeft, ChevronRight, User } from "lucide-react";
import Loader from "@/components/Loader";
import { hoyArgentina } from "@/lib/argentina-time";
import { swalBase } from "@/lib/swalConfig";

interface Turno {
    _id: string;
    userId: { _id: string; nombre: string; apellido: string } | null;
    ingreso: string;
    salida: string | null;
}

function formatHora(iso: string) {
    return new Date(iso).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Argentina/Buenos_Aires" });
}

// Minutos trabajados. Si la salida quedó antes que el ingreso (turno nocturno
// que cruza medianoche), se asume que la salida fue al día siguiente.
function minutosDuracion(ingreso: string, salida: string | null) {
    const inicio = new Date(ingreso).getTime();
    let fin = salida ? new Date(salida).getTime() : Date.now();
    if (fin < inicio) fin += 24 * 60 * 60 * 1000;
    return Math.floor((fin - inicio) / 60000);
}

function formatMinutos(mins: number) {
    if (mins < 60) return `${mins}m`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${h}h${m > 0 ? ` ${m}m` : ""}`;
}

function duracion(ingreso: string, salida: string | null) {
    return formatMinutos(minutosDuracion(ingreso, salida));
}

function nombreEmpleado(t: Turno) {
    if (!t.userId) return "Empleado";
    return `${t.userId.nombre} ${t.userId.apellido}`.trim();
}

function inicioSemana(d: Date) {
    const date = new Date(d);
    const day = date.getDay(); // 0 = domingo
    const diff = (day === 0 ? -6 : 1) - day; // lunes como inicio de semana
    date.setDate(date.getDate() + diff);
    date.setHours(0, 0, 0, 0);
    return date;
}

function formatRangoSemana(inicio: Date) {
    const fin = new Date(inicio);
    fin.setDate(fin.getDate() + 6);
    const f = (d: Date) => d.toLocaleDateString("es-AR", { day: "numeric", month: "short" });
    return `Semana del ${f(inicio)} al ${f(fin)}`;
}

export default function AdminTurnosPage() {
    const { user, loading } = useAuth();
    const router = useRouter();
    const [turnos, setTurnos] = useState<Turno[]>([]);
    const [cargando, setCargando] = useState(true);
    const [filtro, setFiltro] = useState<"hoy" | "semana" | "todos">("hoy");
    const [personaSeleccionada, setPersonaSeleccionada] = useState<string | null>(null);
    const [editId, setEditId] = useState<string | null>(null);
    const [editIngreso, setEditIngreso] = useState("");
    const [editSalida, setEditSalida] = useState("");
    const [guardando, setGuardando] = useState(false);

    useEffect(() => {
        if (!loading && user && !["admin", "superadmin", "cajero"].includes(user.role)) {
            router.replace("/");
        }
    }, [user, loading, router]);

    function abrirEdicion(t: Turno) {
        setEditId(t._id);
        setEditIngreso(formatHora(t.ingreso));
        setEditSalida(t.salida ? formatHora(t.salida) : "");
    }

    async function guardarEdicion(t: Turno) {
        setGuardando(true);
        try {
            const body: Record<string, unknown> = { id: t._id, ingreso: editIngreso };
            if (editSalida) body.salida = editSalida;
            else if (t.salida) body.salida = null;
            const r = await fetch("/api/turnos", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify(body),
            });
            if (r.ok) { setEditId(null); await cargar(); }
        } finally {
            setGuardando(false);
        }
    }

    async function eliminar(id: string, nombre: string) {
        const paso1 = await swalBase.fire({
            icon: "warning",
            title: "¿Eliminar registro?",
            text: `Se eliminará el turno de ${nombre}. Esta acción no se puede deshacer.`,
            showCancelButton: true,
            confirmButtonText: "Sí, eliminar",
            cancelButtonText: "Cancelar",
        });
        if (!paso1.isConfirmed) return;

        const paso2 = await swalBase.fire({
            icon: "error",
            title: "¿Estás seguro?",
            text: "Confirmá que querés eliminar este registro de asistencia.",
            showCancelButton: true,
            confirmButtonText: "Eliminar definitivamente",
            cancelButtonText: "Cancelar",
        });
        if (!paso2.isConfirmed) return;

        await fetch(`/api/turnos?id=${id}`, { method: "DELETE", credentials: "include" });
        setTurnos(prev => prev.filter(t => t._id !== id));
    }

    const cargar = useCallback(async () => {
        setCargando(true);
        let url = "/api/turnos";
        if (filtro === "hoy") url += `?desde=${hoyArgentina()}`;
        else if (filtro === "semana") {
            const hace7 = new Date(); hace7.setDate(hace7.getDate() - 7);
            url += `?desde=${hace7.toISOString().slice(0, 10)}`;
        }
        const r = await fetch(url, { credentials: "include", cache: "no-store" });
        if (r.ok) setTurnos(await r.json());
        setCargando(false);
    }, [filtro]);

    useEffect(() => { cargar(); }, [cargar]);

    // Agrupar por persona
    const porPersona = turnos.reduce<Record<string, Turno[]>>((acc, t) => {
        const key = t.userId?._id ?? "sin-id";
        if (!acc[key]) acc[key] = [];
        acc[key].push(t);
        return acc;
    }, {});

    const personas = Object.entries(porPersona)
        .map(([userId, lista]) => {
            const totalMin = lista.reduce((sum, t) => sum + minutosDuracion(t.ingreso, t.salida), 0);
            const enTurno = lista.some(t => !t.salida);
            return { userId, nombre: nombreEmpleado(lista[0]), enTurno, totalMin, turnos: lista };
        })
        .sort((a, b) => {
            if (a.enTurno !== b.enTurno) return a.enTurno ? -1 : 1;
            return a.nombre.localeCompare(b.nombre);
        });

    const enTurno = turnos.filter(t => !t.salida);
    const personaActiva = personas.find(p => p.userId === personaSeleccionada) ?? null;

    function renderTurnoCard(t: Turno, mostrarNombre: boolean) {
        return (
            <div key={t._id} className={`bg-white rounded-2xl border shadow-sm ${!t.salida ? "border-emerald-300" : "border-gray-200"}`}>
                {editId === t._id ? (
                    /* ── Modo edición ── */
                    <div className="px-4 py-3 space-y-3">
                        <p className="text-sm font-black text-gray-900">{nombreEmpleado(t)}</p>
                        <div className="flex gap-3">
                            <div className="flex-1">
                                <p className="text-xs text-gray-400 mb-1">Entrada</p>
                                <input type="time" value={editIngreso} onChange={e => setEditIngreso(e.target.value)}
                                    className="w-full text-sm font-bold bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 outline-none focus:border-gray-400" />
                            </div>
                            <div className="flex-1">
                                <p className="text-xs text-gray-400 mb-1">Salida</p>
                                <input type="time" value={editSalida} onChange={e => setEditSalida(e.target.value)}
                                    className="w-full text-sm font-bold bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 outline-none focus:border-gray-400" />
                            </div>
                        </div>
                        <div className="flex gap-2">
                            <button onClick={() => guardarEdicion(t)} disabled={guardando}
                                className="flex-1 flex items-center justify-center gap-1.5 bg-gray-900 text-white text-sm font-bold py-2.5 rounded-xl disabled:opacity-50 transition">
                                <Check size={15} /> Guardar
                            </button>
                            <button onClick={() => setEditId(null)}
                                className="flex-1 flex items-center justify-center gap-1.5 border border-gray-200 text-gray-600 text-sm font-bold py-2.5 rounded-xl hover:bg-gray-50 transition">
                                <X size={15} /> Cancelar
                            </button>
                        </div>
                    </div>
                ) : (
                    /* ── Modo lectura ── */
                    <div className="px-4 py-3 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${!t.salida ? "bg-emerald-100" : "bg-gray-100"}`}>
                                <Clock size={16} className={!t.salida ? "text-emerald-600" : "text-gray-500"} />
                            </div>
                            <div>
                                {mostrarNombre && <p className="text-sm font-black text-gray-900">{nombreEmpleado(t)}</p>}
                                <p className="text-xs text-gray-500">
                                    {formatHora(t.ingreso)} → {t.salida ? formatHora(t.salida) : <span className="text-emerald-600 font-semibold">En turno</span>}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <div className="text-right mr-1">
                                <p className="text-xs text-gray-400">Duración</p>
                                <p className="text-sm font-black text-gray-700">{duracion(t.ingreso, t.salida)}</p>
                            </div>
                            <button onClick={() => abrirEdicion(t)}
                                className="p-2 rounded-xl hover:bg-blue-50 text-gray-300 hover:text-blue-500 transition">
                                <Pencil size={15} />
                            </button>
                            <button onClick={() => eliminar(t._id, nombreEmpleado(t))}
                                className="p-2 rounded-xl hover:bg-red-50 text-gray-300 hover:text-red-500 transition">
                                <Trash2 size={15} />
                            </button>
                        </div>
                    </div>
                )}
            </div>
        );
    }

    function renderDetallePersona() {
        if (!personaActiva) return null;

        // Agrupar los turnos de la persona por día
        const porDia = personaActiva.turnos.reduce<Record<string, Turno[]>>((acc, t) => {
            const fecha = new Date(t.ingreso).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" });
            if (!acc[fecha]) acc[fecha] = [];
            acc[fecha].push(t);
            return acc;
        }, {});

        const diasOrdenados = Object.entries(porDia).sort(
            ([, a], [, b]) => new Date(b[0].ingreso).getTime() - new Date(a[0].ingreso).getTime()
        );

        function renderDia([fecha, lista]: [string, Turno[]]) {
            const totalDia = lista.reduce((sum, t) => sum + minutosDuracion(t.ingreso, t.salida), 0);
            return (
                <div key={fecha}>
                    <div className="flex items-center justify-between mb-2">
                        <h3 className="text-xs font-black uppercase tracking-widest text-gray-400 capitalize">{fecha}</h3>
                        <span className="text-xs font-black text-gray-500">{formatMinutos(totalDia)}</span>
                    </div>
                    <div className="space-y-2">
                        {lista.map(t => renderTurnoCard(t, false))}
                    </div>
                </div>
            );
        }

        const periodoLabel = filtro === "hoy" ? "Total hoy" : filtro === "semana" ? "Total últimos 7 días" : "Total general";

        return (
            <div className="space-y-5">
                <button onClick={() => setPersonaSeleccionada(null)}
                    className="flex items-center gap-1.5 text-sm font-bold text-gray-600 hover:text-black transition">
                    <ChevronLeft size={16} /> Volver a todo el personal
                </button>

                <div className="flex items-center justify-between flex-wrap gap-3">
                    <div className="flex items-center gap-3">
                        <div className={`w-11 h-11 rounded-2xl flex items-center justify-center ${personaActiva.enTurno ? "bg-emerald-100" : "bg-gray-100"}`}>
                            <User size={20} className={personaActiva.enTurno ? "text-emerald-600" : "text-gray-500"} />
                        </div>
                        <div>
                            <h2 className="text-xl font-black text-gray-900">{personaActiva.nombre}</h2>
                            {personaActiva.enTurno && (
                                <span className="flex items-center gap-1.5 text-xs font-black text-emerald-600">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> En turno ahora
                                </span>
                            )}
                        </div>
                    </div>
                    <div className="text-right">
                        <p className="text-xs text-gray-400 font-semibold">{periodoLabel}</p>
                        <p className="text-2xl font-black text-gray-900">{formatMinutos(personaActiva.totalMin)}</p>
                    </div>
                </div>

                {filtro === "todos" ? (
                    (() => {
                        // Agrupar los dias por semana (lunes a domingo) con subtotal
                        const porSemana = new Map<number, { inicio: Date; items: [string, Turno[]][] }>();
                        for (const entry of diasOrdenados) {
                            const inicio = inicioSemana(new Date(entry[1][0].ingreso));
                            const key = inicio.getTime();
                            if (!porSemana.has(key)) porSemana.set(key, { inicio, items: [] });
                            porSemana.get(key)!.items.push(entry);
                        }
                        const semanas = Array.from(porSemana.values()).sort((a, b) => b.inicio.getTime() - a.inicio.getTime());
                        return (
                            <div className="space-y-6">
                                {semanas.map(({ inicio, items }) => {
                                    const totalSemana = items.reduce((sum, [, lista]) =>
                                        sum + lista.reduce((s, t) => s + minutosDuracion(t.ingreso, t.salida), 0), 0);
                                    return (
                                        <div key={inicio.getTime()} className="bg-gray-50 rounded-2xl p-3 space-y-4">
                                            <div className="flex items-center justify-between px-1">
                                                <p className="text-xs font-black uppercase tracking-widest text-gray-500">{formatRangoSemana(inicio)}</p>
                                                <p className="text-xs font-black text-gray-700">{formatMinutos(totalSemana)}</p>
                                            </div>
                                            {items.map(renderDia)}
                                        </div>
                                    );
                                })}
                            </div>
                        );
                    })()
                ) : (
                    <div className="space-y-6">
                        {diasOrdenados.map(renderDia)}
                    </div>
                )}
            </div>
        );
    }

    if (loading) return <div className="flex justify-center py-20"><Loader size={48} /></div>;
    if (!user || !["admin", "superadmin", "cajero"].includes(user.role)) return null;

    return (
        <div className="max-w-2xl mx-auto px-4 py-8 space-y-5">
            <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                    <h1 className="text-2xl font-black text-gray-900">Turnos del personal</h1>
                    <p className="text-sm text-gray-400 mt-0.5">Registro de horarios de empleados</p>
                </div>
                {enTurno.length > 0 && (
                    <span className="flex items-center gap-1.5 bg-emerald-100 text-emerald-700 text-xs font-black px-3 py-1.5 rounded-full">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        {enTurno.length} en turno
                    </span>
                )}
            </div>

            {/* Filtro */}
            <div className="flex gap-2">
                {(["hoy", "semana", "todos"] as const).map(f => (
                    <button
                        key={f}
                        onClick={() => setFiltro(f)}
                        className={`px-4 py-1.5 rounded-full text-sm font-bold transition ${filtro === f ? "bg-gray-900 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
                        {f === "hoy" ? "Hoy" : f === "semana" ? "Últimos 7 días" : "Todos"}
                    </button>
                ))}
            </div>

            {cargando ? (
                <div className="flex justify-center py-10"><Loader size={36} /></div>
            ) : turnos.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-10">Sin registros para este período</p>
            ) : personaActiva ? (
                renderDetallePersona()
            ) : (
                <div className="space-y-2">
                    {personas.map(p => (
                        <button key={p.userId} onClick={() => setPersonaSeleccionada(p.userId)}
                            className={`w-full bg-white rounded-2xl border shadow-sm px-4 py-3 flex items-center justify-between transition hover:shadow-md active:scale-[0.99] ${p.enTurno ? "border-emerald-300" : "border-gray-200"}`}>
                            <div className="flex items-center gap-3">
                                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${p.enTurno ? "bg-emerald-100" : "bg-gray-100"}`}>
                                    <User size={16} className={p.enTurno ? "text-emerald-600" : "text-gray-500"} />
                                </div>
                                <div className="text-left">
                                    <p className="text-sm font-black text-gray-900">{p.nombre}</p>
                                    {p.enTurno ? (
                                        <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-600">
                                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> En turno
                                        </span>
                                    ) : (
                                        <p className="text-xs text-gray-400">{p.turnos.length} turno{p.turnos.length !== 1 ? "s" : ""}</p>
                                    )}
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <div className="text-right">
                                    <p className="text-xs text-gray-400">Total</p>
                                    <p className="text-sm font-black text-gray-700">{formatMinutos(p.totalMin)}</p>
                                </div>
                                <ChevronRight size={18} className="text-gray-300" />
                            </div>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

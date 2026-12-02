import { Schema, model, models } from "mongoose";

const PedidoSchema = new Schema(
    {
        userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
        items: [
            {
                menuItemId: { type: Schema.Types.ObjectId, ref: "MenuItem", required: true },
                cantidad: { type: Number, required: true },
                nota: { type: String },
                opcionesSeleccionadas: { type: Map, of: String },
                // false = se agregó después de aceptada y todavía no se imprimió en BARRA/COCINA
                impreso: { type: Boolean, default: true },
                listo: { type: Boolean, default: false },
                // Hora en que se agregó este ítem puntual (no la de la comanda completa)
                creadoEn: { type: Date, default: Date.now },
            },
        ],
        tipoEntrega: { type: String, enum: ["retira", "envio"], default: "retira" },
        direccion: { type: String },
        total: { type: Number },
        costoEnvio: { type: Number, default: 0 },
        estado: {
            type: String,
            enum: ["pendiente", "preparando", "listo", "entregado", "cancelado", "cerrado"],
            default: "pendiente",
        },
        cancelableUntil: { type: Date },
        repartidorAfuera: { type: Boolean, default: false },
        fuente: { type: String, enum: ["cliente", "empleado", "autoservicio"], default: "cliente" },
        numeroDia: { type: Number },
        mesa: { type: String },
        comensales: { type: Number, default: 0 },
        nombreComanda: { type: String },
        notaEmpleado: { type: String },
        notaCliente: { type: String },
        horarioPreferido: { type: String },
        lat: { type: Number },
        lng: { type: Number },
        puntosAcreditados: { type: Boolean, default: false },
        metodoPago: { type: String },
        montoPagado: { type: Number },
        mpPreferenceId: { type: String },
        mpPaymentId: { type: String },
        mpEstadoPago: { type: String, enum: ["pendiente", "aprobado", "rechazado", "en_proceso"] },
        // true = se decidió no reclamar/registrar este ingreso en caja (ej. pago viejo
        // sin conciliar que se escribió a pérdida). El webhook y el cron de reconciliación
        // lo saltean para que no vuelva a aparecer como pendiente en el próximo cierre.
        omitirConciliacionCaja: { type: Boolean, default: false },
        deliveryNumero: { type: Number },
        telefonoContacto: { type: String },
        clienteId:      { type: Schema.Types.ObjectId, ref: "User" },
        eventoId:       { type: Schema.Types.ObjectId, ref: "Evento" },
        comensalesIds:  [{ type: Schema.Types.ObjectId, ref: "User" }],
        primeraComidaAt: { type: Date },
        ultimoItemAt: { type: Date },
    },
    { timestamps: true }
);

export const Pedido = models.Pedido || model("Pedido", PedidoSchema);

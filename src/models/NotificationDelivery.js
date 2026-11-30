import mongoose from "mongoose";

const notificationDeliverySchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    notificationId: { type: mongoose.Schema.Types.ObjectId, ref: "Notification", default: null },
    event: { type: String, required: true, maxlength: 100 },
    channel: { type: String, enum: ["email"], required: true },
    recipient: { type: String, required: true, maxlength: 254 },
    status: { type: String, enum: ["sent", "failed", "skipped"], required: true },
    subject: { type: String, maxlength: 250, default: "" },
    error: { type: String, maxlength: 1000, default: "" },
    dedupeKey: { type: String, required: true, unique: true },
    attemptedAt: { type: Date, default: Date.now },
    sentAt: { type: Date, default: null },
}, { timestamps: true });

const NotificationDelivery =
    mongoose.models.NotificationDelivery ||
    mongoose.model("NotificationDelivery", notificationDeliverySchema);

export default NotificationDelivery;

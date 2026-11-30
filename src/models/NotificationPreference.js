import mongoose from "mongoose";

const notificationPreferenceSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        unique: true,
        index: true,
    },
    emailApplications: { type: Boolean, default: true },
    applicationStatus: { type: Boolean, default: true },
    emailUpdates: { type: Boolean, default: true },
    emailFeedback: { type: Boolean, default: true },
    experienceUpdates: { type: Boolean, default: true },
    internshipRecommendations: { type: Boolean, default: false },
    browserNotifications: { type: Boolean, default: false },
}, { timestamps: true });

const NotificationPreference =
    mongoose.models.NotificationPreference ||
    mongoose.model("NotificationPreference", notificationPreferenceSchema);

export default NotificationPreference;

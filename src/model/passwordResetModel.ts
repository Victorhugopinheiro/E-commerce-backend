import mongoose, { Schema } from "mongoose";

const passwordResetSchema = new Schema({
  tokenHash: { type: String, required: true, unique: true },
  userId: {
    type: Schema.Types.ObjectId,
    ref: "user",
    required: true,
    index: true,
  },
  expiresAt: { type: Date, required: true },
});

passwordResetSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const passwordResetModel =
  mongoose.models.passwordReset ||
  mongoose.model("passwordReset", passwordResetSchema);

export default passwordResetModel;

import { Schema, model } from "mongoose";

const UserVerificationSchema = new Schema(
    {
        "uid" : String,
        "uString" : String,
        "createdAt" : Date,
        "expiresAt" : Date 
    }
)

export default model("user-verifications", UserVerificationSchema)
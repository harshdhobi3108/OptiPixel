import {Schema, model} from "mongoose";

const UserSchema = new Schema({
  username: {
    type: String,
    required: true,
    unique: true,
  },
  name: {
    type: String,
  },
  email: {
    type: email,
    required: true,
    unique: true,
  },
  password: {
    type: String,
    required: true,
    minLength: 8,
    maxlength: 20
  },
  verified: {
    type: Boolean,
  },
  img_count: {
    type: Number,
  },
  recent: {
    type: Array,
  },
},
{
  timestamps: true
});

export default model("users", UserSchema);

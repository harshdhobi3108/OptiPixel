import { Schema as _Schema, model } from "mongoose";
const Schema = _Schema;

const WorkspaceSchema = new _Schema(
  {
    name: {
      type: String,
      required: true,
    },
    uid: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    images: {
      type: Array,
    },
  },
  { unique: true, index: { fields: ["uid", "name"] } }
);

export default model("workspaces", WorkspaceSchema);

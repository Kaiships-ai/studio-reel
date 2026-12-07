import {
  resolveWithinProject
} from "./chunk-R6DRVCJT.js";

// src/helpers/requestSubPath.ts
import { existsSync } from "fs";
import { decodedUrlPath, decodeWellFormedEscapes } from "@hyperframes/parsers/asset-paths";
import { decodeWellFormedEscapes as decodeWellFormedEscapes2 } from "@hyperframes/parsers/asset-paths";
function requestSubPath(url, route) {
  const routeSegments = route.split("/");
  const segments = new URL(url).pathname.split("/");
  const matchesAt = (start2) => routeSegments.every(
    (part, at) => start2 + at < segments.length && (part.startsWith(":") || decodeWellFormedEscapes(segments[start2 + at]) === part)
  );
  const start = segments.findIndex((_, at) => matchesAt(at));
  if (start < 0) return null;
  return decodeWellFormedEscapes(segments.slice(start + routeSegments.length).join("/"));
}
function requestedProjectPath(projectDir, field) {
  const trimmed = field.trim().replace(/^[.]\//, "");
  const named = resolveWithinProject(projectDir, trimmed);
  return named && existsSync(named) ? trimmed : decodedUrlPath(trimmed);
}

export {
  requestSubPath,
  requestedProjectPath,
  decodeWellFormedEscapes2 as decodeWellFormedEscapes
};

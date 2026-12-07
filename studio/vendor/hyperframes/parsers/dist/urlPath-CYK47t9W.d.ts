declare function decodeUrlPathVariants(path: string): string[];
declare function decodeWellFormedEscapes(path: string): string;
declare function splitUrlSuffix(urlValue: string): {
    basePath: string;
    suffix: string;
};
declare function decodedUrlPath(url: string): string;
declare function encodeUrlPath(path: string): string;
declare function decodeCssEscapes(text: string): string;

export { decodeCssEscapes as a, decodeWellFormedEscapes as b, decodedUrlPath as c, decodeUrlPathVariants as d, encodeUrlPath as e, splitUrlSuffix as s };

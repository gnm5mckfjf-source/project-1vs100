declare const require: {
  context(dir: string, recursive: boolean, pattern: RegExp): { keys(): string[]; (key: string): unknown };
};

declare module 'express' {
  export interface Request {
    body: Record<string, unknown>;
    params: Record<string, string>;
    query: Record<string, string | undefined>;
    headers: Record<string, string | undefined>;
    method: string;
  }
  export interface Response {
    status(code: number): Response;
    json(body: unknown): Response;
    end(): void;
    setHeader(name: string, value: string): void;
  }
  export type NextFunction = () => void;
  export type RequestHandler = (req: Request, res: Response, next: NextFunction) => void;
  export interface ExpressApp {
    use(handler: RequestHandler): void;
    get(path: string, handler: RequestHandler): void;
    post(path: string, handler: RequestHandler): void;
    delete(path: string, handler: RequestHandler): void;
    listen(port: number, cb?: () => void): unknown;
  }
  function express(): ExpressApp;
  namespace express {
    function json(opts?: { limit?: string }): RequestHandler;
  }
  export default express;
}

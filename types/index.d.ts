import { FastifyPluginCallback, FastifySchema, RouteOptions } from 'fastify'
import {
  OpenAPI,
  OpenAPIV2,
  OpenAPIV3,
  // eslint-disable-next-line camelcase
  OpenAPIV3_1
} from 'openapi-types'

/**
 * Swagger-UI Vendor Extensions
 * @see https://support.smartbear.com/swaggerhub/docs/apis/vendor-extensions.html#api-docs-x-tokenname
 */
declare module 'openapi-types' {
  namespace OpenAPIV3 {
    interface OAuth2SecurityScheme {
      'x-tokenName'?: string;
    }
  }
  namespace OpenAPIV2 {
    interface SecuritySchemeOauth2Base {
      'x-tokenName'?: string;
    }
  }
}

declare module 'fastify' {
  interface FastifyInstance {
    swagger:
    ((opts?: { yaml?: false }) => OpenAPI.Document) &
    ((opts: { yaml: true }) => string) &
    ((opts: { yaml: boolean }) => OpenAPI.Document | string);

    swaggerCSP: {
      script: string[];
      style: string[];
    }
  }

  interface FastifySchema {
    hide?: boolean;
    deprecated?: boolean;
    tags?: readonly string[];
    description?: string;
    summary?: string;
    consumes?: readonly string[];
    produces?: readonly string[];
    externalDocs?: OpenAPIV2.ExternalDocumentationObject | OpenAPIV3.ExternalDocumentationObject;
    security?: ReadonlyArray<{ [securityLabel: string]: readonly string[] }>;
    /**
     * OpenAPI operation unique identifier
     */
    operationId?: string;
  }

  interface RouteShorthandOptions {
    links?: {
      [statusCode: string]: OpenAPIV3.ResponseObject['links'];
    }
  }

  interface FastifyContextConfig {
    swaggerTransform?: fastifySwagger.SwaggerTransform | false;
    swagger?: {
      exposeHeadRoute?: boolean
    }
  }
}

type SwaggerDocumentObject = {
  swaggerObject: Partial<OpenAPIV2.Document>;
} | {
  // eslint-disable-next-line camelcase
  openapiObject: Partial<OpenAPIV3.Document | OpenAPIV3_1.Document | fastifySwagger.OpenAPIV3_2.Document>;
}

type FastifySwagger = FastifyPluginCallback<fastifySwagger.SwaggerOptions>

declare namespace fastifySwagger {
  /**
   * OpenAPI 3.2.0 additions on top of the 3.1 types provided by `openapi-types`.
   * @see https://spec.openapis.org/oas/v3.2.0.html
   */
  export namespace OpenAPIV3_2 {
    export interface TagObject extends OpenAPIV3.TagObject {
      summary?: string;
      parent?: string;
      kind?: string;
    }
    // eslint-disable-next-line camelcase
    export interface ServerObject extends OpenAPIV3_1.ServerObject {
      name?: string;
    }
    // eslint-disable-next-line camelcase
    export type PathItemObject<T extends {} = {}> = OpenAPIV3_1.PathItemObject<T> & {
      // eslint-disable-next-line camelcase
      query?: OpenAPIV3_1.OperationObject<T>;
      /** Operations of the HTTP methods without a fixed field, keyed by the method as sent in the request */
      // eslint-disable-next-line camelcase
      additionalOperations?: Record<string, OpenAPIV3_1.OperationObject<T>>;
    }
    // eslint-disable-next-line camelcase
    export type Document<T extends {} = {}> = Omit<OpenAPIV3_1.Document<T>, 'tags' | 'servers' | 'paths'> & {
      $self?: string;
      tags?: TagObject[];
      servers?: ServerObject[];
      paths?: Record<string, PathItemObject<T> | undefined>;
    }
  }

  export type SwaggerOptions = (FastifyStaticSwaggerOptions | FastifyDynamicSwaggerOptions)
  export interface FastifySwaggerOptions {
    mode?: 'static' | 'dynamic';
  }

  type JSONValue =
    | string
    | null
    | number
    | boolean
    | JSONObject
    | Array<JSONValue>

  export interface JSONObject {
    [key: string]: JSONValue;
  }

  export type SwaggerTransform<S extends FastifySchema = FastifySchema> = ({
    schema,
    url,
    route,
    ...documentObject
  }: {
    schema: S;
    url: string;
    route: RouteOptions;
  } & SwaggerDocumentObject) => { schema: FastifySchema; url: string }

  // eslint-disable-next-line camelcase
  export type SwaggerTransformObject = (documentObject: SwaggerDocumentObject) => Partial<OpenAPIV2.Document> | Partial<OpenAPIV3.Document | OpenAPIV3_1.Document | OpenAPIV3_2.Document>

  export interface FastifyDynamicSwaggerOptions extends FastifySwaggerOptions {
    mode?: 'dynamic';
    swagger?: Partial<OpenAPIV2.Document>;
    // eslint-disable-next-line camelcase
    openapi?: Partial<OpenAPIV3.Document | OpenAPIV3_1.Document | OpenAPIV3_2.Document>
    hiddenTag?: string;
    hideUntagged?: boolean;

    /** Include HEAD routes in the definitions */
    exposeHeadRoutes?: boolean;

    /**
     * Strips matching base path from routes in documentation
     * @default true
     */
    stripBasePath?: boolean;
    /**
     * custom function to transform the route's schema and url
     */
    transform?: SwaggerTransform;

    /**
     * custom function to transform the openapi or swagger object before it is rendered
     */
    transformObject?: SwaggerTransformObject;

    /** Overrides the Fastify decorator. */
    decorator?: 'swagger' | (string & Record<never, never>);

    refResolver?: {
      /** Clone the input schema without changing it. Default to `false`. */
      clone?: boolean;
      buildLocalReference: (
        /** The `json` that is being resolved. */
        json: JSONObject,
        /** The `baseUri` object of the schema. */
        baseUri: {
          scheme?: string;
          userinfo?: string;
          host?: string;
          port?: number | string;
          path?: string;
          query?: string;
          fragment?: string;
          reference?: string;
          error?: string;
        },
        /** `fragment` is the `$ref` string when the `$ref` is a relative reference. */
        fragment: string,
        /** `i` is a local counter to generate a unique key. */
        i: number
      ) => string;
    }

    /**
     * Whether to convert const definitions to enum definitions.
     * const support was added in OpenAPI 3.1, but not all tools support it.
     * This option only affects OpenAPI documents.
     * @default true
     */
    convertConstToEnum?: boolean;

    /**
     * Whether to keep the keywords beside a `$ref` as written, eg:
     * `{ $ref, description }`, instead of moving the `$ref` into an `allOf`.
     * A Schema Object is JSON Schema 2020-12 since OpenAPI 3.1, where the
     * keywords beside a `$ref` are valid, but swagger-ui ignores them.
     * This option only affects OpenAPI 3.1 and later documents: OpenAPI 3.0
     * and Swagger 2.0 ignore the keywords beside a `$ref`, so the `allOf` is
     * always generated there.
     * @default false
     */
    keepRefSiblings?: boolean;
  }

  export interface StaticPathSpec {
    path: string;
    postProcessor?: (spec: OpenAPI.Document) => OpenAPI.Document;
    baseDir: string;
  }

  export interface StaticDocumentSpec {
    document: OpenAPIV2.Document | OpenAPIV3.Document;
  }

  export interface FastifyStaticSwaggerOptions extends FastifySwaggerOptions {
    mode: 'static';
    specification: StaticPathSpec | StaticDocumentSpec;
  }

  export function formatParamUrl (paramUrl: string): string

  export const fastifySwagger: FastifySwagger
  export { fastifySwagger as default }
}

declare function fastifySwagger (...params: Parameters<FastifySwagger>): ReturnType<FastifySwagger>

export = fastifySwagger

export type CompileTypesType = {
    filePattern?: string;
    inputDir?: string;
    destination?: string;
    prependFiles?: string[];
};

export type ProjectCliArgsType = Record<string, unknown> & {
    watch?: boolean;
    slim?: boolean;
    dev?: boolean;
    deps?: string;
    minify?: string;
    storybook?: number;
    'style-patterns'?: string;
    verbose?: boolean;
    noTypes?: boolean;
};


export type ProjectTestCountType = {
    total?: number;
    passed?: number;
    failed?: number;
    skipped?: number;
}

export type ProjectTestSuiteResponseType = {
    success?: boolean;
    payload: Record<string, unknown> | undefined | boolean;
    count?: ProjectTestCountType;
} | undefined;

export type ProjectTestPayloadsType = {
    jest?: ProjectTestSuiteResponseType;
    storybook?: ProjectTestSuiteResponseType;
    hook?: ProjectTestSuiteResponseType;
    [key: string]: ProjectTestSuiteResponseType | undefined;
};


export type ProjectTestResponseType = {
    payloads: ProjectTestPayloadsType;
    count: ProjectTestCountType;
    success: boolean;
};

export type ProjectTestConfigType = Record<string, unknown> & {
    ci?: boolean;
    watch?: boolean;
    jest?: boolean;
    build?: boolean;
    browsers?: string;
    storybook?: boolean;
    port?: number;
    query?: string;
    silent?: boolean;
    verbose?: boolean;
};

export type DeferredOperationType = {
    name?: string;
    description?: string;
    operation: () => Promise<unknown>;
};

/**
 * TypeScript 7 type-checker helpers for extracting ConfigType properties.
 */
/**
 * @typedef {import('./cem-utils.types.js').DescriptorType} DescriptorType
 * @typedef {import('typescript/ast').Node} TsNode
 * @typedef {import('typescript/ast').PropertyName} TsPropertyName
 * @typedef {import('typescript/ast').TypeElement} TsTypeElement
 * @typedef {import('typescript/ast').TypeNode} TsTypeNode
 * @typedef {import('typescript/ast').TypeReferenceNode} TsTypeReferenceNode
 * @typedef {import('typescript/ast').SourceFile} TsSourceFile
 * @typedef {import('typescript/sync').Checker} TsChecker
 * @typedef {import('typescript/sync').Program} TsProgram
 * @typedef {import('typescript/sync').Symbol} TsSymbol
 */
/* eslint-disable security/detect-non-literal-fs-filename */
import { existsSync } from 'fs';
import { API, ModuleKind, ScriptTarget, SymbolFlags, TypeFormatFlags } from 'typescript/sync';
import {
    isArrayTypeNode,
    isIdentifier,
    isInterfaceDeclaration,
    isIntersectionTypeNode,
    isLiteralTypeNode,
    isNumericLiteral,
    isParameterDeclaration,
    isParenthesizedTypeNode,
    isPropertyDeclaration,
    isPropertySignatureDeclaration,
    isStringLiteral,
    isTypeAliasDeclaration,
    isTypeLiteralNode,
    isTypeReferenceNode,
    isUnionTypeNode
} from 'typescript/ast/is';

/**
 * Returns the resolved declarations for a TypeScript 7 symbol.
 * @param {TsSymbol | undefined} symbol
 * @param {TsProgram} program
 * @returns {TsNode[]}
 */
function resolveSymbolDeclarations(symbol, program) {
    const result = [];
    for (const handle of symbol?.declarations || []) {
        const declaration = handle.resolve(program.getProject());
        if (declaration) result.push(declaration);
    }
    return result;
}

/**
 * Returns the type node from a property-like member when available.
 * @param {TsNode} member
 * @returns {TsTypeNode | undefined}
 */
function getMemberTypeNode(member) {
    if (!member) return undefined;
    if (
        isPropertySignatureDeclaration(member) ||
        isPropertyDeclaration(member) ||
        isParameterDeclaration(member)
    ) {
        return member.type;
    }
    return undefined;
}

/**
 * Returns true when the expanded type needs parentheses before an array suffix is appended.
 * @param {string} text
 * @returns {boolean}
 */
function needsParenthesesForArray(text) {
    return /\|/.test(text) && !/^\(.*\)$/.test(text.trim());
}

/**
 * Formats an array type string, wrapping union elements when needed.
 * @param {string} elementText
 * @returns {string}
 */
function formatArrayTypeText(elementText) {
    const wrappedText = needsParenthesesForArray(elementText) ? `(${elementText})` : elementText;
    return `${wrappedText}[]`;
}

/**
 * Expands a union type node.
 * @param {TsChecker} checker
 * @param {TsProgram} program
 * @param {import('typescript/ast').UnionTypeNode} node
 * @param {TsSourceFile} sourceFile
 * @param {Set<string>} seen
 * @returns {string | null}
 */
function expandUnionTypeText(checker, program, node, sourceFile, seen) {
    const parts = node.types
        .map(
            part =>
                expandTypeNodeText(checker, program, part, sourceFile, seen) ||
                part.getText(sourceFile).trim()
        )
        .filter(Boolean);
    return parts.length ? parts.join(' | ') : null;
}

/**
 * Expands an array-like type reference such as Array<T> or ReadonlyArray<T>.
 * @param {TsChecker} checker
 * @param {TsProgram} program
 * @param {TsTypeReferenceNode} node
 * @param {TsSourceFile} sourceFile
 * @param {Set<string>} seen
 * @returns {string | null}
 */
function expandArrayReferenceTypeText(checker, program, node, sourceFile, seen) {
    const elementText = expandTypeNodeText(checker, program, node.typeArguments?.[0], sourceFile, seen);
    return elementText ? formatArrayTypeText(elementText) : null;
}

/**
 * Expands a referenced type alias when possible.
 * @param {TsChecker} checker
 * @param {TsProgram} program
 * @param {TsTypeReferenceNode} node
 * @param {TsSourceFile} sourceFile
 * @param {Set<string>} seen
 * @returns {string | null}
 */
function expandReferencedAliasTypeText(checker, program, node, sourceFile, seen) {
    const typeNameText = node.typeName.getText(sourceFile).trim();
    if (seen.has(typeNameText)) return null;

    const symbol = checker.getSymbolAtLocation(node.typeName);
    for (const declaration of resolveSymbolDeclarations(symbol, program)) {
        if (!isTypeAliasDeclaration(declaration)) continue;

        const nextSeen = new Set(seen);
        nextSeen.add(typeNameText);
        const expanded = expandTypeNodeText(
            checker,
            program,
            declaration.type,
            declaration.getSourceFile(),
            nextSeen
        );
        if (expanded) return expanded;
    }

    return null;
}

/**
 * Expands a type node into a stable text representation, resolving simple aliases when possible.
 * @param {TsChecker} checker
 * @param {TsProgram} program
 * @param {TsNode | undefined} node
 * @param {TsSourceFile} sourceFile
 * @param {Set<string>} seen
 * @returns {string | null}
 */
function expandTypeNodeText(checker, program, node, sourceFile, seen = new Set()) {
    if (!node) return null;

    if (isParenthesizedTypeNode(node)) {
        const inner = expandTypeNodeText(checker, program, node.type, sourceFile, seen);
        return inner ? `(${inner})` : null;
    }

    if (isArrayTypeNode(node)) {
        const elementText = expandTypeNodeText(checker, program, node.elementType, sourceFile, seen);
        return elementText ? formatArrayTypeText(elementText) : null;
    }

    if (isUnionTypeNode(node)) {
        return expandUnionTypeText(checker, program, node, sourceFile, seen);
    }

    if (isLiteralTypeNode(node)) {
        return node.getText(sourceFile).trim();
    }

    if (isTypeReferenceNode(node)) {
        const typeNameText = node.typeName.getText(sourceFile).trim();
        if (
            (typeNameText === 'Array' || typeNameText === 'ReadonlyArray') &&
            node.typeArguments?.length === 1
        ) {
            return expandArrayReferenceTypeText(checker, program, node, sourceFile, seen);
        }
        return expandReferencedAliasTypeText(checker, program, node, sourceFile, seen);
    }

    return null;
}

/**
 * Returns a stable type string for a property-like node.
 * @param {TsChecker} checker
 * @param {TsProgram} program
 * @param {TsNode} member
 * @returns {string}
 */
function getMemberTypeText(checker, program, member) {
    const sourceFile = member.getSourceFile();
    const typeNode = getMemberTypeNode(member);
    if (typeNode) {
        const expandedTypeText = expandTypeNodeText(checker, program, typeNode, sourceFile);
        if (expandedTypeText) return expandedTypeText;
        const type = checker.getTypeFromTypeNode(typeNode);
        return checker.typeToString(type, member, TypeFormatFlags.NoTruncation);
    }

    const type = checker.getTypeAtLocation(member);
    return checker.typeToString(type, member, TypeFormatFlags.NoTruncation);
}

/**
 * Returns the name node for a property-like member.
 * @param {TsNode} member
 * @returns {TsPropertyName | undefined}
 */
function getMemberNameNode(member) {
    if (isPropertySignatureDeclaration(member) || isPropertyDeclaration(member)) {
        return member.name;
    }
    return undefined;
}

/**
 * Returns the symbol for a property-like member.
 * @param {TsChecker} checker
 * @param {TsNode} member
 * @returns {TsSymbol | undefined}
 */
function getMemberSymbol(checker, member) {
    const nameNode = getMemberNameNode(member);
    return nameNode ? checker.getSymbolAtLocation(nameNode) : undefined;
}

/**
 * Returns documentation attached to a member symbol.
 * @param {TsChecker} checker
 * @param {TsNode} member
 * @returns {string | undefined}
 */
function getMemberJsDoc(checker, member) {
    const symbol = getMemberSymbol(checker, member);
    return symbol ? checker.getDocumentationCommentOfSymbol(symbol) || undefined : undefined;
}

/**
 * Returns a plain string for a property name node.
 * @param {TsPropertyName} nameNode
 * @returns {string | undefined}
 */
function getPropertyNameText(nameNode) {
    if (isIdentifier(nameNode)) return nameNode.text;
    if (isStringLiteral(nameNode) || isNumericLiteral(nameNode)) return nameNode.text;
    return undefined;
}

/**
 * Extracts property descriptors from AST members.
 * @param {TsChecker} checker
 * @param {TsProgram} program
 * @param {readonly TsTypeElement[]} members
 * @returns {DescriptorType[]}
 */
function propsFromMembers(checker, program, members) {
    const result = [];
    for (const member of members) {
        const nameNode = getMemberNameNode(member);
        if (!nameNode) continue;
        const name = getPropertyNameText(nameNode);
        if (!name) continue;

        const typeNode = getMemberTypeNode(member);
        const symbol = getMemberSymbol(checker, member);
        result.push({
            name,
            originalTypeText: typeNode?.getText(member.getSourceFile()).trim(),
            typeText: getMemberTypeText(checker, program, member),
            optional: Boolean(symbol?.flags && symbol.flags & SymbolFlags.Optional),
            jsDoc: getMemberJsDoc(checker, member)
        });
    }
    return result;
}

/**
 * Resolves a referenced type and returns its property descriptors.
 * @param {TsChecker} checker
 * @param {TsProgram} program
 * @param {TsTypeReferenceNode} typeReference
 * @returns {DescriptorType[]}
 */
function gatherPropsFromTypeReference(checker, program, typeReference) {
    const type = checker.getTypeFromTypeNode(typeReference);
    const result = [];
    for (const symbol of type.getProperties()) {
        const typeAtLocation = checker.getTypeOfSymbolAtLocation(symbol, typeReference);
        result.push({
            name: symbol.name,
            typeText: checker.typeToString(typeAtLocation, typeReference, TypeFormatFlags.NoTruncation),
            optional: Boolean(symbol.flags & SymbolFlags.Optional),
            jsDoc: checker.getDocumentationCommentOfSymbol(symbol) || undefined
        });
    }
    return result;
}

/**
 * Extracts properties from a matching declaration.
 * @param {TsChecker} checker
 * @param {TsProgram} program
 * @param {TsNode} declaration
 * @returns {DescriptorType[]}
 */
function extractFromDeclaration(checker, program, declaration) {
    if (isInterfaceDeclaration(declaration)) {
        return propsFromMembers(checker, program, declaration.members);
    }
    if (!isTypeAliasDeclaration(declaration)) return [];

    if (isTypeLiteralNode(declaration.type)) {
        return propsFromMembers(checker, program, declaration.type.members);
    }
    if (isIntersectionTypeNode(declaration.type)) {
        const result = [];
        for (const part of declaration.type.types) {
            if (isTypeLiteralNode(part)) {
                result.push(...propsFromMembers(checker, program, part.members));
            } else if (isTypeReferenceNode(part)) {
                result.push(...gatherPropsFromTypeReference(checker, program, part));
            }
        }
        return result;
    }
    return [];
}

/**
 * Parses a ConfigType with TypeScript 7 and returns its property descriptors.
 * @param {string} typesFilePath
 * @param {string} sourceText
 * @param {string | undefined | null} typeName
 * @returns {DescriptorType[]}
 */
export function parseConfigTypeWithChecker(typesFilePath, sourceText, typeName) {
    if (!typesFilePath || !sourceText || !existsSync(typesFilePath)) return [];

    const api = new API();
    let program;
    try {
        program = api.createProgram([typesFilePath], {
            allowJs: true,
            target: ScriptTarget.ESNext,
            module: ModuleKind.ESNext,
            skipLibCheck: true
        });
        const sourceFile = program.getSourceFile(typesFilePath);
        if (!sourceFile) return [];

        const checker = program.getProject().checker;
        for (const statement of sourceFile.statements) {
            if (!isTypeAliasDeclaration(statement) && !isInterfaceDeclaration(statement)) continue;
            const name = statement.name.text;
            if (typeName ? name === typeName : /ConfigType$/.test(name)) {
                const descriptors = extractFromDeclaration(checker, program, statement);
                if (descriptors.length) return descriptors;
            }
        }
        return [];
    } finally {
        program?.dispose();
        api.close();
    }
}

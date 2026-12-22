import { readFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { describe, test, expect } from '@jest/globals';
import { parseConfigTypeWithChecker } from './cem-types-checker.utils.js';

const typesFilePath = resolve(
    dirname(fileURLToPath(import.meta.url)),
    '../../../../../../ui/src/components/core/arpaElement/arpaElement.types.d.ts'
);
const sourceText = readFileSync(typesFilePath, 'utf8');

describe('arpadroid CEM types checker utils', () => {
    test('expands aliased literal unions for array properties', () => {
        const props = parseConfigTypeWithChecker(
            typesFilePath,
            sourceText,
            'ArpaElementConfigType'
        );
        const templateTypes = props.find(prop => prop.name === 'templateTypes');

        expect(templateTypes).toEqual({
            name: 'templateTypes',
            originalTypeText: 'TemplateContentMode[]',
            typeText: "('add' | 'content' | 'prepend' | 'append' | 'list-item' | 'view')[]",
            optional: true,
            jsDoc: undefined
        });
    });

    test('creates and disposes repeated programs', () => {
        const expectedProps = parseConfigTypeWithChecker(
            typesFilePath,
            sourceText,
            'ArpaElementConfigType'
        );

        for (let run = 0; run < 5; run += 1) {
            const props = parseConfigTypeWithChecker(
                typesFilePath,
                sourceText,
                'ArpaElementConfigType'
            );
            expect(props).toEqual(expectedProps);
        }
    });
});

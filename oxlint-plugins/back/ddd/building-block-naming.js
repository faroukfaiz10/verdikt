import {
  baseClassFor,
  blockKinds,
  classSuffixFor,
  locateModuleFile,
  parseBlockFileName,
  parseStubFileName,
  toPascalCase,
} from "./block-file-names.js";
import { folderOf, readFileNamesIn } from "./folder-listing.js";
import {
  collectExportedClasses,
  readBareBaseClassName,
  readPropsArgumentName,
} from "./type-shapes.js";

export const buildingBlockNaming = {
  id: "building-block-naming",
  meta: {
    type: "problem",
    docs: {
      description:
        "Make the file, class, base class, props type, folder and stub of each domain building block tell the same name.",
    },
    schema: [],
  },
  create(context) {
    const place = locateModuleFile(context.filename);
    if (!place.insideModules || place.fileName.endsWith(".spec.ts")) return {};
    return {
      Program(program) {
        const block = parseBlockFileName(place.fileName);
        if (block !== null && place.insideDomain)
          reviewBlockFile(context, program, place, block);
        else reportMisplacedBlockClasses(context, program, place);
        if (!place.insideDomain) return;
        if (place.fileName.endsWith(".exceptions.ts"))
          reportBadExceptionNames(context, program, place);
        if (place.fileName.endsWith(".stub.ts"))
          reportMislabelledStub(context, program, place);
      },
    };
  },
};

function reviewBlockFile(context, program, place, block) {
  const classes = collectExportedClasses(program);
  if (classes.length !== 1) {
    context.report({
      node: program,
      message: explainClassCount(place.fileName, classes.length),
    });
    return;
  }
  const [blockClass] = classes;
  const className = blockClass.id?.name ?? "(unnamed class)";
  const pascal = toPascalCase(block.radical);
  const expectedName = pascal + classSuffixFor(block.kind);
  if (className !== expectedName) {
    context.report({
      node: blockClass,
      message: `The class ${className} in ${place.fileName} should be called ${expectedName} to match the file name. Rename the class or the file so both tell the same story.`,
    });
  }
  reportBaseOrPropsMismatch(
    context,
    blockClass,
    className,
    block.kind,
    `${pascal}Props`,
  );
  reportFolderMismatch(context, program, place, block);
}

function explainClassCount(fileName, count) {
  if (count === 0) {
    return `${fileName} is named like an entity, aggregate or value object file, yet no class is exported from it. Such a file owns a single exported class: export it, or switch the file to .types.ts when it only declares types.`;
  }
  return `${fileName} has ${count} exported classes, while files of this kind are limited to one. Give every additional class a <radical>.<kind>.ts file of its own.`;
}

function reportBaseOrPropsMismatch(
  context,
  blockClass,
  className,
  kind,
  expectedProps,
) {
  const expectedBase = baseClassFor(kind);
  if (readBareBaseClassName(blockClass) !== expectedBase) {
    context.report({
      node: blockClass,
      message: `${className} is declared in a .${kind}.ts file, so its base class has to be ${expectedBase}. Blocks with an identity (entities, aggregates) build on Entity; blocks equal by their fields (value objects) build on ValueObject.`,
    });
    return;
  }
  const propsName = readPropsArgumentName(blockClass);
  if (!propsName?.endsWith("Props") || propsName === expectedProps) return;
  context.report({
    node: blockClass,
    message: `${className} passes "${propsName}" to its base class, but the props type for this file is "${expectedProps}". Rename that type, or pass a primitive when the block holds one bare value.`,
  });
}

function reportFolderMismatch(context, program, place, block) {
  if (place.folderName === block.radical) return;
  if (block.kind !== "vo") {
    context.report({
      node: program,
      message: `${place.fileName} is stored under "${place.folderName}", whereas its folder ought to be "${block.radical}". Move the file into a folder with that name, or rename the file.`,
    });
    return;
  }
  const siblings = readFileNamesIn(folderOf(context.filename));
  if (
    siblings.some(
      (name) => name.endsWith(".entity.ts") || name.endsWith(".aggregate.ts"),
    )
  )
    return;
  context.report({
    node: program,
    message: `${place.fileName} is stored under "${place.folderName}": that folder is not named "${block.radical}" and holds neither a .entity.ts nor a .aggregate.ts file. Give the value object a folder of its own, or place it with the entity or aggregate it describes.`,
  });
}

function reportMisplacedBlockClasses(context, program, place) {
  if (place.fileName.endsWith(".dto.ts")) return;
  for (const declared of collectExportedClasses(program)) {
    const name = declared.id?.name;
    if (!name || name.endsWith("Dto") || name.endsWith("DTO")) continue;
    const kind = blockKinds.find((candidate) =>
      name.endsWith(classSuffixFor(candidate)),
    );
    if (kind === undefined) continue;
    const suffix = classSuffixFor(kind);
    context.report({
      node: declared,
      message: `${name} carries the "${suffix}" suffix while living in ${place.fileName}, outside any block file of domain/. The DDD boundary rules only inspect *.${kind}.ts files below domain/, so this class escapes them: relocate the class into domain/<radical>/<radical>.${kind}.ts, or rename it without "${suffix}".`,
    });
  }
}

function reportBadExceptionNames(context, program, place) {
  for (const declared of collectExportedClasses(program)) {
    const name = declared.id?.name;
    if (!name || name.endsWith("Exception")) continue;
    const stem = name.endsWith("Error") ? name.slice(0, -"Error".length) : name;
    context.report({
      node: declared,
      message: `${name} in ${place.fileName} lacks the Exception ending that the application layer relies on to recognise domain failures. Call it "${stem}Exception".`,
    });
  }
}

function reportMislabelledStub(context, program, place) {
  const { radical, declaredKind } = parseStubFileName(place.fileName);
  const neighbours = new Set(readFileNamesIn(folderOf(context.filename)));
  const siblingKind = blockKinds.find((kind) =>
    neighbours.has(`${radical}.${kind}.ts`),
  );
  if (siblingKind === undefined || siblingKind === declaredKind) return;
  const siblingFile = `${radical}.${siblingKind}.ts`;
  const expectedStub = `${radical}.${siblingKind}.stub.ts`;
  const message =
    declaredKind === null
      ? `The stub ${place.fileName} stands in for ${siblingFile} but hides its kind; rename it ${expectedStub}.`
      : `The stub ${place.fileName} claims kind "${declaredKind}", yet the block next to it is ${siblingFile}; rename it ${expectedStub}.`;
  context.report({ node: program, message });
}

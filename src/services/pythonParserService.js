// 模块定位：src/services/pythonParserService.js。
// 公开接口：parsePythonBindingSource、createParseError。
/**
 * 创建解析错误（createParseError）。
 * @param message 消息。
 * @param line 连线；省略时使用 null。
 * 返回路径：error。
 * 成员写入：error.code、error.line；调用时需考虑这些状态变更。
 */
function createParseError(message, line = null) {
  /**
   * Create parse error.
   * Return case: the error value.
   * Updates member state: error.code, error.line.
   */
  const error = new Error(`PYTHON_PARSE_ERROR: ${message}`);
  error.code = 'PYTHON_PARSE_ERROR';
  error.line = line;
  return error;
}

/**
 * 规范化源（normalizeSource）。
 * @param source 源。
 * 返回路径：source.replace(/\r\n/g, '\n')。
 */
function normalizeSource(source) {
  /**
   * Normalize source.
   * Return case: the result of source.replace.
   * Delegates to source.replace.
   */
  return source.replace(/\r\n/g, '\n');
}

/**
 * 解析模块元数据（parseModuleMetadata）。
 * @param source 源。
 * @param fileName 文件名称。
 * 返回字段：moduleName（module名称）、description（说明）。
 */
function parseModuleMetadata(source, fileName) {
  /**
   * Parse module metadata.
   * Return case: an object with moduleName, description.
   * Delegates to source.match, docBlock.match, fileName.replace.
   */
  const docstringMatch = source.match(/("""|''')([\s\S]*?)\1/);
  const docBlock = docstringMatch?.[2] ?? '';
  const moduleName = docBlock.match(/Module:\s*([A-Za-z0-9_]+)/)?.[1] ?? fileName.replace(/\.py$/i, '');
  const description = docBlock.match(/Description:\s*(.+)/)?.[1]?.trim() ?? '';
  return { moduleName, description };
}

/**
 * 收集Top级别Functions（collectTopLevelFunctions）。
 * @param source 源。
 * 返回路径：functions .sort((left, right) => left.startIndex - right.startIndex) .map((item, index, list) => ({ ...item, endIndex: l。
 * 分支条件：indent.length !== 0；满足时进入对应处理路径。
 */
function collectTopLevelFunctions(source) {
  /**
   * Collect top level functions.
   * Return case: functions .sort((left, right) => left.startIndex - right.startIndex) .map((item, index, list) => ({ .
   * Updates member state: functions.
   * Delegates to regex.exec, source.slice, functions.push.
   * Delegates to match[].trim, functions.sort.
   */
  const regex =
    /(^|\n)([ \t]*)(#\s*@entry\s*\n)?([ \t]*)def\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([\s\S]*?)\)\s*(?:->\s*([^\n:]+))?:[ \t]*(?:#\s*(.*))?/g;
  const functions = [];
  let match;

  while ((match = regex.exec(source))) {
    const indent = match[4] ?? '';
    if (indent.length !== 0) {
      continue;
    }

    const startIndex = match.index + match[1].length;
    const line = source.slice(0, startIndex).split('\n').length;
    functions.push({
      startIndex,
      line,
      isEntry: Boolean(match[3]),
      name: match[5],
      paramsSource: match[6],
      returnAnnotation: match[7]?.trim() ?? '',
      headerComment: match[8]?.trim() ?? ''
    });
  }

  return functions
    .sort((left, right) => left.startIndex - right.startIndex)
    .map((item, index, list) => ({
      ...item,
      endIndex: list[index + 1]?.startIndex ?? source.length
    }));
}

/**
 * 选取条目函数（pickEntryFunction）。
 * @param functions functions。
 * 返回路径：tagged。
 * 返回路径：processFn。
 * 分支条件：functions.length === 0；满足时进入对应处理路径。
 * 分支条件：tagged；满足时进入对应处理路径。
 * 后续分支条件：processFn；按函数中的先后顺序参与处理。
 * 后续分支条件：functions.length === 1；按函数中的先后顺序参与处理。
 * 显式抛错：createParseError；由上层调用链处理失败结果。
 */
function pickEntryFunction(functions) {
  /**
   * Coordinate pick entry function.
   * Return case: the tagged value.
   * Return case: the process fn value.
   * Return case: functions[0].
   * Early exit when tagged: the tagged value.
   * Early exit when processFn: the process fn value.
   * Early exit when functions.length === 1: functions[0].
   * Delegates to createParseError, functions.find.
   * Throws createParseError('未找到可识别的入口函数').
   * Throws createParseError('找到多个顶层函数，但没有 @entry 或 process 入口').
   */
  if (functions.length === 0) {
    throw createParseError('未找到可识别的入口函数');
  }

  const tagged = functions.find((item) => item.isEntry);
  if (tagged) {
    return tagged;
  }

  const processFn = functions.find((item) => item.name === 'process');
  if (processFn) {
    return processFn;
  }

  if (functions.length === 1) {
    return functions[0];
  }

  throw createParseError('找到多个顶层函数，但没有 @entry 或 process 入口');
}

/**
 * splitTop级别Comma列表（splitTopLevelCommaList）。
 * @param text 文本。
 * 返回路径：parts。
 * 分支条件：char === '(' || char === '[' || char === '{'；满足时进入对应处理路径。
 * 分支条件：char === ')' || char === ']' || char === '}'；满足时进入对应处理路径。
 * 后续分支条件：char === ',' && depth === 0；按函数中的先后顺序参与处理。
 * 后续分支条件：current.trim()；按函数中的先后顺序参与处理。
 * 后续分支条件：current.trim()；按函数中的先后顺序参与处理。
 */
function splitTopLevelCommaList(text) {
  /**
   * Split top level comma list.
   * Return case: the parts value.
   * Updates member state: parts.
   * Delegates to current.trim, parts.push.
   */
  const parts = [];
  let current = '';
  let depth = 0;

  for (const char of text) {
    if (char === '(' || char === '[' || char === '{') depth += 1;
    if (char === ')' || char === ']' || char === '}') depth = Math.max(0, depth - 1);

    if (char === ',' && depth === 0) {
      if (current.trim()) {
        parts.push(current.trim());
      }
      current = '';
      continue;
    }

    current += char;
  }

  if (current.trim()) {
    parts.push(current.trim());
  }

  return parts;
}

/**
 * strip角色Prefix（stripRolePrefix）。
 * @param comment 注释。
 * 返回路径：String(comment ?? '') .trim() .replace(/^(输入|输出|中间变量|观测变量|可观测变量)\s*[:：]\s* /u, '') .trim()。
 */
function stripRolePrefix(comment) {
  /**
   * Coordinate strip role prefix.
   * Return case: String(comment ?? '') .trim() .replace(/^(输入|输出|中间变量|观测变量|可观测变量)\s*[:：]\s* /u, '') .trim().
   */
  return String(comment ?? '')
    .trim()
    .replace(/^(输入|输出|中间变量|观测变量|可观测变量)\s*[:：]\s*/u, '')
    .trim();
}

/**
 * clean显示名称（cleanDisplayName）。
 * @param { name, comment } 按字段解构的输入。
 * 返回路径：cleanedComment || name。
 */
function cleanDisplayName({ name, comment }) {
  /**
   * Coordinate clean display name.
   * Return case: cleanedComment || name.
   * Delegates to stripRolePrefix.
   */
  const cleanedComment = stripRolePrefix(comment);
  return cleanedComment || name;
}

/**
 * 解析角色注释列表（parseRoleCommentList）。
 * @param comment 注释。
 * 返回路径：cleaned ? splitTopLevelCommaList(cleaned) : []。
 */
function parseRoleCommentList(comment) {
  /**
   * Parse role comment list.
   * Return case: the result of splitTopLevelCommaList or an empty array.
   * Delegates to stripRolePrefix, splitTopLevelCommaList.
   */
  const cleaned = stripRolePrefix(comment);
  return cleaned ? splitTopLevelCommaList(cleaned) : [];
}

/**
 * splitParam签名And注释（splitParamSignatureAndComment）。
 * @param segment segment。
 * 返回字段：signature（signature）、comment（comment）。
 * 分支条件：hashIndex < 0；满足时进入对应处理路径。
 */
function splitParamSignatureAndComment(segment) {
  /**
   * Split param signature and comment.
   * Return case: an object with signature, comment.
   * Early exit when hashIndex < 0: an object with signature, comment.
   * Delegates to segment.indexOf, segment.trim, segment.slice.
   */
  const hashIndex = segment.indexOf('#');
  if (hashIndex < 0) {
    return {
      signature: segment.trim().replace(/,$/, ''),
      comment: ''
    };
  }

  return {
    signature: segment.slice(0, hashIndex).trim().replace(/,$/, ''),
    comment: segment.slice(hashIndex + 1).trim()
  };
}

/**
 * 解析参数（parseParams）。
 * @param paramsSource 参数源。
 * @param baseLine 基础连线。
 * @param headerComment 头部注释；省略时使用 ''。
 * 返回路径：rawParts.map((part, index) => { const { signature, comment: inlineComment } = typeof part === 'string' ? splitParamSigna。
 * 分支条件：paramsSource.includes('#')；满足时进入对应处理路径。
 */
function parseParams(paramsSource, baseLine, headerComment = '') {
  /**
   * Parse params.
   * Return case: the mapped collection.
   * Delegates to parseRoleCommentList, paramsSource.matchAll, paramsSource.includes.
   * Delegates to paramsSource.split, splitTopLevelCommaList, rawParts.map.
   */
  const compactComments = parseRoleCommentList(headerComment);
  const namedParameterMarkers = new Set(
    [...paramsSource.matchAll(/@(?:parameter|param|config)\b\s*[:：]\s*([A-Za-z_][A-Za-z0-9_]*)/gi)]
      .map((match) => match[1])
  );
  const rawParts = [];

  if (paramsSource.includes('#')) {
    paramsSource
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .forEach((line) => {
        /**
         * Callback within parseParams for the enclosing operation.
         * @param line Line supplied by the caller.
         * Delegates to splitParamSignatureAndComment, splitTopLevelCommaList, signature.replace.
         */
        const { signature, comment } = splitParamSignatureAndComment(line);
        const parts = splitTopLevelCommaList(signature.replace(/,$/, '')).filter(Boolean);
        const inlineComments = parseRoleCommentList(comment);
        parts.forEach((part, index) => {
          /**
           * Callback for parts.forEach within parseParams.
           * @param part Part supplied by the caller.
           * @param index Zero-based position in the current sequence.
           * Updates member state: rawParts.
           * Delegates to rawParts.push, stripRolePrefix.
           */
          rawParts.push({
            signature: part,
            comment: inlineComments[index] ?? (parts.length === 1 ? stripRolePrefix(comment) : '')
          });
        });
      });
  } else {
    splitTopLevelCommaList(paramsSource)
      .filter(Boolean)
      .forEach((signature, index) => {
        /**
         * Callback within parseParams for the enclosing operation.
         * @param signature Signature supplied by the caller.
         * @param index Zero-based position in the current sequence.
         * Updates member state: rawParts.
         * Delegates to rawParts.push.
         */
        rawParts.push({
          signature,
          comment: compactComments[index] ?? ''
        });
      });
  }

  return rawParts.map((part, index) => {
    /**
     * Callback for rawParts.map within parseParams.
     * @param part Part supplied by the caller.
     * @param index Zero-based position in the current sequence.
     * @returns an object with name, displayName, type, default, comment; spread fields preserve the supplied base record.
     * Delegates to splitParamSignatureAndComment, signature.trim, createParseError.
     * Throws createParseError(`无法解析参数定义: ${signature}`, baseLine + index).
     */
    const { signature, comment: inlineComment } = typeof part === 'string'
      ? splitParamSignatureAndComment(part)
      : part;
    const match = signature
      .trim()
      .match(/^([A-Za-z_][A-Za-z0-9_]*)(?:\s*:\s*([^=]+?))?(?:\s*=\s*(.+))?$/);

    if (!match) {
      throw createParseError(`无法解析参数定义: ${signature}`, baseLine + index);
    }

    const rawComment = inlineComment || compactComments[index] || '';
    // A default value is part of Python's calling convention, not proof that the
    // argument is a component property.  For example, `process(socket02=0.0)`
    // still exposes socket02 as a canvas input.  Authors can opt in to a model
    // parameter with an inline marker such as `# @parameter: gain`.
    const markerMatch = /@(?:parameter|param|config)\b(?:\s*[:：]\s*([A-Za-z_][A-Za-z0-9_]*))?/i.exec(rawComment);
    const isParameter = namedParameterMarkers.has(match[1])
      || Boolean(markerMatch && (!markerMatch[1] || markerMatch[1] === match[1]));
    const comment = stripRolePrefix(rawComment)
      .replace(/@(?:parameter|param|config)\b\s*[:：-]?\s*/i, '')
      .trim();
    return {
      name: match[1],
      displayName: cleanDisplayName({ name: match[1], comment }),
      type: match[2]?.trim() ?? 'any',
      default: match[3]?.trim() ?? null,
      comment,
      ...(isParameter ? { parameter: true } : {})
    };
  });
}

/**
 * 获取函数Body（getFunctionBody）。
 * @param source 源。
 * @param fn fn。
 * 返回路径：''。
 * 返回路径：fullSlice.slice(headerEndIndex + 1)。
 * 分支条件：headerEndIndex === -1；满足时进入对应处理路径。
 */
function getFunctionBody(source, fn) {
  /**
   * Resolve function body.
   * Return case: "".
   * Return case: the result of fullSlice.slice.
   * Early exit when headerEndIndex === -1: "".
   * Delegates to source.slice, fullSlice.indexOf, fullSlice.slice.
   */
  const fullSlice = source.slice(fn.startIndex, fn.endIndex);
  const headerEndIndex = fullSlice.indexOf('\n');
  if (headerEndIndex === -1) {
    return '';
  }
  return fullSlice.slice(headerEndIndex + 1);
}

/**
 * 查找Balanced块（findBalancedBlock）。
 * @param source 源。
 * @param startIndex 启动索引。
 * @param openChar 打开Char；省略时使用 '{'。
 * @param closeChar 关闭Char；省略时使用 '}'。
 * 返回路径：source.slice(startIndex, index + 1)。
 * 返回路径：null。
 * 分支条件：quote；满足时进入对应处理路径。
 * 分支条件：escaped；满足时进入对应处理路径。
 * 后续分支条件：char === '\\'；按函数中的先后顺序参与处理。
 * 后续分支条件：char === quote；按函数中的先后顺序参与处理。
 * 后续分支条件：char === '"' || char === "'"；按函数中的先后顺序参与处理。
 */
function findBalancedBlock(source, startIndex, openChar = '{', closeChar = '}') {
  /**
   * Find balanced block.
   * Return case: the result of source.slice.
   * Return case: null.
   * Early exit when depth === 0: the result of source.slice.
   * Delegates to source.slice.
   */
  let depth = 0;
  let quote = '';
  let escaped = false;

  for (let index = startIndex; index < source.length; index += 1) {
    const char = source[index];
    if (quote) {
      if (escaped) {
        escaped = false;
      } else if (char === '\\') {
        escaped = true;
      } else if (char === quote) {
        quote = '';
      }
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      continue;
    }
    if (char === openChar) {
      depth += 1;
    } else if (char === closeChar) {
      depth -= 1;
      if (depth === 0) {
        return source.slice(startIndex, index + 1);
      }
    }
  }
  return null;
}

/**
 * 提取Direct映射键集合（extractDirectMappingKeys）。
 * @param mappingSource 映射源。
 * 返回路径：keys。
 * 分支条件：quote；满足时进入对应处理路径。
 * 分支条件：escaped；满足时进入对应处理路径。
 * 后续分支条件：char === '\\'；按函数中的先后顺序参与处理。
 * 后续分支条件：char === quote；按函数中的先后顺序参与处理。
 * 后续分支条件：char === '{'；按函数中的先后顺序参与处理。
 */
function extractDirectMappingKeys(mappingSource) {
  /**
   * Coordinate extract direct mapping keys.
   * Return case: the keys value.
   * Updates member state: keys.
   * Delegates to mappingSource.slice, keys.push.
   */
  const keys = [];
  let depth = 0;
  let quote = '';
  let escaped = false;

  for (let index = 0; index < mappingSource.length; index += 1) {
    const char = mappingSource[index];
    if (quote) {
      if (escaped) {
        escaped = false;
      } else if (char === '\\') {
        escaped = true;
      } else if (char === quote) {
        quote = '';
      }
      continue;
    }
    if (char === '{') {
      depth += 1;
      continue;
    }
    if (char === '}') {
      depth -= 1;
      continue;
    }
    if (depth !== 1 || (char !== '"' && char !== "'")) {
      continue;
    }

    const keyStart = index + 1;
    const keyQuote = char;
    let keyEnd = keyStart;
    while (keyEnd < mappingSource.length && mappingSource[keyEnd] !== keyQuote) {
      if (mappingSource[keyEnd] === '\\') keyEnd += 1;
      keyEnd += 1;
    }
    if (keyEnd >= mappingSource.length) {
      break;
    }
    let cursor = keyEnd + 1;
    while (/\s/.test(mappingSource[cursor] ?? '')) cursor += 1;
    if (mappingSource[cursor] === ':') {
      const key = mappingSource.slice(keyStart, keyEnd);
      if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) {
        keys.push(key);
      }
    }
    index = keyEnd;
  }

  return keys;
}

/**
 * 解析Named输出集合（parseNamedOutputs）。
 * @param body body。
 * 返回路径：[]。
 * 返回路径：mapping ? extractDirectMappingKeys(mapping) : []。
 * 分支条件：returnIndex < 0；满足时进入对应处理路径。
 * 分支条件：!outputsMatch；满足时进入对应处理路径。
 */
function parseNamedOutputs(body) {
  /**
   * Parse named outputs.
   * Return case: an empty array.
   * Return case: the result of extractDirectMappingKeys or an empty array.
   * Early exit when returnIndex < 0: an empty array.
   * Early exit when !outputsMatch: an empty array.
   * Delegates to body.lastIndexOf, body.slice, outputsMatch[].lastIndexOf.
   * Delegates to findBalancedBlock, extractDirectMappingKeys.
   */
  const returnIndex = body.lastIndexOf('return');
  if (returnIndex < 0) {
    return [];
  }
  const returnSource = body.slice(returnIndex);
  const outputsMatch = /["']outputs["']\s*:\s*\{/.exec(returnSource);
  if (!outputsMatch) {
    return [];
  }
  const mappingStart = returnIndex + outputsMatch.index + outputsMatch[0].lastIndexOf('{');
  const mapping = findBalancedBlock(body, mappingStart);
  return mapping ? extractDirectMappingKeys(mapping) : [];
}

/**
 * 解析输出集合（parseOutputs）。
 * @param body body。
 * @param returnAnnotation 返回Annotation。
 * 返回路径：namedOutputs.map((name) => ({ name, displayName: name, type: 'float', comment: '' }))。
 * 返回路径：Array.from({ length: Math.max(1, outputCount) }, (_, index) => { const name = `output_${index}`; const comment = stripRo。
 * 分支条件：namedOutputs.length；满足时进入对应处理路径。
 * 分支条件：returnMatch?.[1]；满足时进入对应处理路径。
 * 后续分支条件：/Tuple?\[/.test(returnAnnotation)；按函数中的先后顺序参与处理。
 */
function parseOutputs(body, returnAnnotation) {
  /**
   * Parse outputs.
   * Return case: the mapped collection.
   * Return case: the result of Array.from.
   * Early exit when namedOutputs.length: the mapped collection.
   * Delegates to parseNamedOutputs, namedOutputs.map, body.split.
   * Delegates to returnLine.match, parseRoleCommentList, splitTopLevelCommaList.
   * Delegates to returnAnnotation.replace.
   */
  const namedOutputs = parseNamedOutputs(body);
  if (namedOutputs.length) {
    return namedOutputs.map((name) => ({
      name,
      displayName: name,
      type: 'float',
      comment: ''
    }));
  }

  const bodyLines = body.split('\n');
  const returnLine = [...bodyLines].reverse().find((line) => line.trim().startsWith('return '));
  const returnMatch = returnLine?.match(/return\s+(.+?)(?:\s*#\s*(.+))?$/);
  const outputCommentParts = parseRoleCommentList(returnMatch?.[2] ?? '');

  let outputCount = 1;
  if (returnMatch?.[1]) {
    outputCount = splitTopLevelCommaList(returnMatch[1]).length;
  } else if (/Tuple?\[/.test(returnAnnotation)) {
    outputCount = splitTopLevelCommaList(returnAnnotation.replace(/^Tuple?\[/, '').replace(/\]$/, '')).length;
  }

  return Array.from({ length: Math.max(1, outputCount) }, (_, index) => {
    /**
     * Callback for Array.from within parseOutputs.
     * @param _ Unused element value; the callback relies on the accompanying index.
     * @param index Zero-based position in the current sequence.
     * @returns an object with name, displayName, type, comment.
     * Delegates to stripRolePrefix, cleanDisplayName.
     */
    const name = `output_${index}`;
    const comment = stripRolePrefix(outputCommentParts[index] ?? '');
    return {
      name,
      displayName: cleanDisplayName({ name, comment }),
      type: 'float',
      comment
    };
  });
}

/**
 * 解析Observable变量集合（parseObservableVars）。
 * @param body body。
 * 返回路径：vars。
 * 分支条件：!lines[index].includes('@observable')；满足时进入对应处理路径。
 * 分支条件：!line；满足时进入对应处理路径。
 * 后续分支条件：match；按函数中的先后顺序参与处理。
 */
function parseObservableVars(body) {
  /**
   * Parse observable vars.
   * Return case: the vars value.
   * Updates member state: vars.
   * Delegates to body.split, lines[].includes, lines[].trim.
   * Delegates to line.match, stripRolePrefix, vars.push.
   * Delegates to cleanDisplayName.
   */
  const lines = body.split('\n');
  const vars = [];

  for (let index = 0; index < lines.length; index += 1) {
    if (!lines[index].includes('@observable')) {
      continue;
    }

    for (let nextIndex = index + 1; nextIndex < lines.length; nextIndex += 1) {
      const line = lines[nextIndex].trim();
      if (!line) {
        continue;
      }
      const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=.*?(?:#\s*(.+))?$/);
      if (match) {
        const comment = stripRolePrefix(match[2] ?? '');
        vars.push({
          name: match[1],
          displayName: cleanDisplayName({ name: match[1], comment }),
          type: 'float',
          comment
        });
      }
      break;
    }
  }

  return vars;
}

/**
 * 解析Python绑定源（parsePythonBindingSource）。
 * @param { fileName, source } 按字段解构的输入。
 * 返回字段：fileName（文件名称）、moduleName（module名称）、description（说明）、entryFunction（条目Function）、inputs（输入集合）、outputs（输出集合）、middleVars（middleVars）、rawSource（原始源）。
 */
export function parsePythonBindingSource({ fileName, source }) {
  /**
   * Parse python binding source.
   * Return case: an object with fileName, moduleName, description, entryFunction, inputs, outputs, middleVars, rawSource.
   * Delegates to normalizeSource, parseModuleMetadata, collectTopLevelFunctions.
   * Delegates to pickEntryFunction, getFunctionBody, parseParams.
   * Delegates to parseOutputs, parseObservableVars.
   */
  const normalizedSource = normalizeSource(source);
  const { moduleName, description } = parseModuleMetadata(normalizedSource, fileName);
  const functions = collectTopLevelFunctions(normalizedSource);
  const entryFunction = pickEntryFunction(functions);
  const body = getFunctionBody(normalizedSource, entryFunction);

  return {
    fileName,
    moduleName,
    description,
    entryFunction: entryFunction.name,
    inputs: parseParams(entryFunction.paramsSource, entryFunction.line, entryFunction.headerComment),
    outputs: parseOutputs(body, entryFunction.returnAnnotation),
    middleVars: parseObservableVars(body),
    rawSource: normalizedSource
  };
}

export { createParseError };

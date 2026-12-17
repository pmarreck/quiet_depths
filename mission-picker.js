globalThis.quietDepthsElmReady = import('./game-math.js').then(({gameMath:Math}) => {
(function() {
(function(scope){
'use strict';

function F(arity, fun, wrapper) {
  wrapper.a = arity;
  wrapper.f = fun;
  return wrapper;
}

function F2(fun) {
  return F(2, fun, function(a) { return function(b) { return fun(a,b); }; })
}
function F3(fun) {
  return F(3, fun, function(a) {
    return function(b) { return function(c) { return fun(a, b, c); }; };
  });
}
function F4(fun) {
  return F(4, fun, function(a) { return function(b) { return function(c) {
    return function(d) { return fun(a, b, c, d); }; }; };
  });
}
function F5(fun) {
  return F(5, fun, function(a) { return function(b) { return function(c) {
    return function(d) { return function(e) { return fun(a, b, c, d, e); }; }; }; };
  });
}
function F6(fun) {
  return F(6, fun, function(a) { return function(b) { return function(c) {
    return function(d) { return function(e) { return function(f) {
    return fun(a, b, c, d, e, f); }; }; }; }; };
  });
}
function F7(fun) {
  return F(7, fun, function(a) { return function(b) { return function(c) {
    return function(d) { return function(e) { return function(f) {
    return function(g) { return fun(a, b, c, d, e, f, g); }; }; }; }; }; };
  });
}
function F8(fun) {
  return F(8, fun, function(a) { return function(b) { return function(c) {
    return function(d) { return function(e) { return function(f) {
    return function(g) { return function(h) {
    return fun(a, b, c, d, e, f, g, h); }; }; }; }; }; }; };
  });
}
function F9(fun) {
  return F(9, fun, function(a) { return function(b) { return function(c) {
    return function(d) { return function(e) { return function(f) {
    return function(g) { return function(h) { return function(i) {
    return fun(a, b, c, d, e, f, g, h, i); }; }; }; }; }; }; }; };
  });
}

function A2(fun, a, b) {
  return fun.a === 2 ? fun.f(a, b) : fun(a)(b);
}
function A3(fun, a, b, c) {
  return fun.a === 3 ? fun.f(a, b, c) : fun(a)(b)(c);
}
function A4(fun, a, b, c, d) {
  return fun.a === 4 ? fun.f(a, b, c, d) : fun(a)(b)(c)(d);
}
function A5(fun, a, b, c, d, e) {
  return fun.a === 5 ? fun.f(a, b, c, d, e) : fun(a)(b)(c)(d)(e);
}
function A6(fun, a, b, c, d, e, f) {
  return fun.a === 6 ? fun.f(a, b, c, d, e, f) : fun(a)(b)(c)(d)(e)(f);
}
function A7(fun, a, b, c, d, e, f, g) {
  return fun.a === 7 ? fun.f(a, b, c, d, e, f, g) : fun(a)(b)(c)(d)(e)(f)(g);
}
function A8(fun, a, b, c, d, e, f, g, h) {
  return fun.a === 8 ? fun.f(a, b, c, d, e, f, g, h) : fun(a)(b)(c)(d)(e)(f)(g)(h);
}
function A9(fun, a, b, c, d, e, f, g, h, i) {
  return fun.a === 9 ? fun.f(a, b, c, d, e, f, g, h, i) : fun(a)(b)(c)(d)(e)(f)(g)(h)(i);
}




var _JsArray_empty = [];

function _JsArray_singleton(value)
{
    return [value];
}

function _JsArray_length(array)
{
    return array.length;
}

var _JsArray_initialize = F3(function(size, offset, func)
{
    var result = new Array(size);

    for (var i = 0; i < size; i++)
    {
        result[i] = func(offset + i);
    }

    return result;
});

var _JsArray_initializeFromList = F2(function (max, ls)
{
    var result = new Array(max);

    for (var i = 0; i < max && ls.b; i++)
    {
        result[i] = ls.a;
        ls = ls.b;
    }

    result.length = i;
    return _Utils_Tuple2(result, ls);
});

var _JsArray_unsafeGet = F2(function(index, array)
{
    return array[index];
});

var _JsArray_unsafeSet = F3(function(index, value, array)
{
    var length = array.length;
    var result = new Array(length);

    for (var i = 0; i < length; i++)
    {
        result[i] = array[i];
    }

    result[index] = value;
    return result;
});

var _JsArray_push = F2(function(value, array)
{
    var length = array.length;
    var result = new Array(length + 1);

    for (var i = 0; i < length; i++)
    {
        result[i] = array[i];
    }

    result[length] = value;
    return result;
});

var _JsArray_foldl = F3(function(func, acc, array)
{
    var length = array.length;

    for (var i = 0; i < length; i++)
    {
        acc = A2(func, array[i], acc);
    }

    return acc;
});

var _JsArray_foldr = F3(function(func, acc, array)
{
    for (var i = array.length - 1; i >= 0; i--)
    {
        acc = A2(func, array[i], acc);
    }

    return acc;
});

var _JsArray_map = F2(function(func, array)
{
    var length = array.length;
    var result = new Array(length);

    for (var i = 0; i < length; i++)
    {
        result[i] = func(array[i]);
    }

    return result;
});

var _JsArray_indexedMap = F3(function(func, offset, array)
{
    var length = array.length;
    var result = new Array(length);

    for (var i = 0; i < length; i++)
    {
        result[i] = A2(func, offset + i, array[i]);
    }

    return result;
});

var _JsArray_slice = F3(function(from, to, array)
{
    return array.slice(from, to);
});

var _JsArray_appendN = F3(function(n, dest, source)
{
    var destLen = dest.length;
    var itemsToCopy = n - destLen;

    if (itemsToCopy > source.length)
    {
        itemsToCopy = source.length;
    }

    var size = destLen + itemsToCopy;
    var result = new Array(size);

    for (var i = 0; i < destLen; i++)
    {
        result[i] = dest[i];
    }

    for (var i = 0; i < itemsToCopy; i++)
    {
        result[i + destLen] = source[i];
    }

    return result;
});



// LOG

var _Debug_log = F2(function(tag, value)
{
	return value;
});

var _Debug_log_UNUSED = F2(function(tag, value)
{
	console.log(tag + ': ' + _Debug_toString(value));
	return value;
});


// TODOS

function _Debug_todo(moduleName, region)
{
	return function(message) {
		_Debug_crash(8, moduleName, region, message);
	};
}

function _Debug_todoCase(moduleName, region, value)
{
	return function(message) {
		_Debug_crash(9, moduleName, region, value, message);
	};
}


// TO STRING

function _Debug_toString(value)
{
	return '<internals>';
}

function _Debug_toString_UNUSED(value)
{
	return _Debug_toAnsiString(false, value);
}

function _Debug_toAnsiString(ansi, value)
{
	if (typeof value === 'function')
	{
		return _Debug_internalColor(ansi, '<function>');
	}

	if (typeof value === 'boolean')
	{
		return _Debug_ctorColor(ansi, value ? 'True' : 'False');
	}

	if (typeof value === 'number')
	{
		return _Debug_numberColor(ansi, value + '');
	}

	if (value instanceof String)
	{
		return _Debug_charColor(ansi, "'" + _Debug_addSlashes(value, true) + "'");
	}

	if (typeof value === 'string')
	{
		return _Debug_stringColor(ansi, '"' + _Debug_addSlashes(value, false) + '"');
	}

	if (typeof value === 'object' && '$' in value)
	{
		var tag = value.$;

		if (typeof tag === 'number')
		{
			return _Debug_internalColor(ansi, '<internals>');
		}

		if (tag[0] === '#')
		{
			var output = [];
			for (var k in value)
			{
				if (k === '$') continue;
				output.push(_Debug_toAnsiString(ansi, value[k]));
			}
			return '(' + output.join(',') + ')';
		}

		if (tag === 'Set_elm_builtin')
		{
			return _Debug_ctorColor(ansi, 'Set')
				+ _Debug_fadeColor(ansi, '.fromList') + ' '
				+ _Debug_toAnsiString(ansi, $elm$core$Set$toList(value));
		}

		if (tag === 'RBNode_elm_builtin' || tag === 'RBEmpty_elm_builtin')
		{
			return _Debug_ctorColor(ansi, 'Dict')
				+ _Debug_fadeColor(ansi, '.fromList') + ' '
				+ _Debug_toAnsiString(ansi, $elm$core$Dict$toList(value));
		}

		if (tag === 'Array_elm_builtin')
		{
			return _Debug_ctorColor(ansi, 'Array')
				+ _Debug_fadeColor(ansi, '.fromList') + ' '
				+ _Debug_toAnsiString(ansi, $elm$core$Array$toList(value));
		}

		if (tag === '::' || tag === '[]')
		{
			var output = '[';

			value.b && (output += _Debug_toAnsiString(ansi, value.a), value = value.b)

			for (; value.b; value = value.b) // WHILE_CONS
			{
				output += ',' + _Debug_toAnsiString(ansi, value.a);
			}
			return output + ']';
		}

		var output = '';
		for (var i in value)
		{
			if (i === '$') continue;
			var str = _Debug_toAnsiString(ansi, value[i]);
			var c0 = str[0];
			var parenless = c0 === '{' || c0 === '(' || c0 === '[' || c0 === '<' || c0 === '"' || str.indexOf(' ') < 0;
			output += ' ' + (parenless ? str : '(' + str + ')');
		}
		return _Debug_ctorColor(ansi, tag) + output;
	}

	if (typeof DataView === 'function' && value instanceof DataView)
	{
		return _Debug_stringColor(ansi, '<' + value.byteLength + ' bytes>');
	}

	if (typeof File !== 'undefined' && value instanceof File)
	{
		return _Debug_internalColor(ansi, '<' + value.name + '>');
	}

	if (typeof value === 'object')
	{
		var output = [];
		for (var key in value)
		{
			var field = key[0] === '_' ? key.slice(1) : key;
			output.push(_Debug_fadeColor(ansi, field) + ' = ' + _Debug_toAnsiString(ansi, value[key]));
		}
		if (output.length === 0)
		{
			return '{}';
		}
		return '{ ' + output.join(', ') + ' }';
	}

	return _Debug_internalColor(ansi, '<internals>');
}

function _Debug_addSlashes(str, isChar)
{
	var s = str
		.replace(/\\/g, '\\\\')
		.replace(/\n/g, '\\n')
		.replace(/\t/g, '\\t')
		.replace(/\r/g, '\\r')
		.replace(/\v/g, '\\v')
		.replace(/\0/g, '\\0');

	if (isChar)
	{
		return s.replace(/\'/g, '\\\'');
	}
	else
	{
		return s.replace(/\"/g, '\\"');
	}
}

function _Debug_ctorColor(ansi, string)
{
	return ansi ? '\x1b[96m' + string + '\x1b[0m' : string;
}

function _Debug_numberColor(ansi, string)
{
	return ansi ? '\x1b[95m' + string + '\x1b[0m' : string;
}

function _Debug_stringColor(ansi, string)
{
	return ansi ? '\x1b[93m' + string + '\x1b[0m' : string;
}

function _Debug_charColor(ansi, string)
{
	return ansi ? '\x1b[92m' + string + '\x1b[0m' : string;
}

function _Debug_fadeColor(ansi, string)
{
	return ansi ? '\x1b[37m' + string + '\x1b[0m' : string;
}

function _Debug_internalColor(ansi, string)
{
	return ansi ? '\x1b[36m' + string + '\x1b[0m' : string;
}

function _Debug_toHexDigit(n)
{
	return String.fromCharCode(n < 10 ? 48 + n : 55 + n);
}


// CRASH


function _Debug_crash(identifier)
{
	throw new Error('https://github.com/elm/core/blob/1.0.0/hints/' + identifier + '.md');
}


function _Debug_crash_UNUSED(identifier, fact1, fact2, fact3, fact4)
{
	switch(identifier)
	{
		case 0:
			throw new Error('What node should I take over? In JavaScript I need something like:\n\n    Elm.Main.init({\n        node: document.getElementById("elm-node")\n    })\n\nYou need to do this with any Browser.sandbox or Browser.element program.');

		case 1:
			throw new Error('Browser.application programs cannot handle URLs like this:\n\n    ' + document.location.href + '\n\nWhat is the root? The root of your file system? Try looking at this program with `elm reactor` or some other server.');

		case 2:
			var jsonErrorString = fact1;
			throw new Error('Problem with the flags given to your Elm program on initialization.\n\n' + jsonErrorString);

		case 3:
			var portName = fact1;
			throw new Error('There can only be one port named `' + portName + '`, but your program has multiple.');

		case 4:
			var portName = fact1;
			var problem = fact2;
			throw new Error('Trying to send an unexpected type of value through port `' + portName + '`:\n' + problem);

		case 5:
			throw new Error('Trying to use `(==)` on functions.\nThere is no way to know if functions are "the same" in the Elm sense.\nRead more about this at https://package.elm-lang.org/packages/elm/core/latest/Basics#== which describes why it is this way and what the better version will look like.');

		case 6:
			var moduleName = fact1;
			throw new Error('Your page is loading multiple Elm scripts with a module named ' + moduleName + '. Maybe a duplicate script is getting loaded accidentally? If not, rename one of them so I know which is which!');

		case 8:
			var moduleName = fact1;
			var region = fact2;
			var message = fact3;
			throw new Error('TODO in module `' + moduleName + '` ' + _Debug_regionToString(region) + '\n\n' + message);

		case 9:
			var moduleName = fact1;
			var region = fact2;
			var value = fact3;
			var message = fact4;
			throw new Error(
				'TODO in module `' + moduleName + '` from the `case` expression '
				+ _Debug_regionToString(region) + '\n\nIt received the following value:\n\n    '
				+ _Debug_toString(value).replace('\n', '\n    ')
				+ '\n\nBut the branch that handles it says:\n\n    ' + message.replace('\n', '\n    ')
			);

		case 10:
			throw new Error('Bug in https://github.com/elm/virtual-dom/issues');

		case 11:
			throw new Error('Cannot perform mod 0. Division by zero error.');
	}
}

function _Debug_regionToString(region)
{
	if (region.bo.be === region.aq.be)
	{
		return 'on line ' + region.bo.be;
	}
	return 'on lines ' + region.bo.be + ' through ' + region.aq.be;
}



// EQUALITY

function _Utils_eq(x, y)
{
	for (
		var pair, stack = [], isEqual = _Utils_eqHelp(x, y, 0, stack);
		isEqual && (pair = stack.pop());
		isEqual = _Utils_eqHelp(pair.a, pair.b, 0, stack)
		)
	{}

	return isEqual;
}

function _Utils_eqHelp(x, y, depth, stack)
{
	if (x === y)
	{
		return true;
	}

	if (typeof x !== 'object' || x === null || y === null)
	{
		typeof x === 'function' && _Debug_crash(5);
		return false;
	}

	if (depth > 100)
	{
		stack.push(_Utils_Tuple2(x,y));
		return true;
	}

	/**_UNUSED/
	if (x.$ === 'Set_elm_builtin')
	{
		x = $elm$core$Set$toList(x);
		y = $elm$core$Set$toList(y);
	}
	if (x.$ === 'RBNode_elm_builtin' || x.$ === 'RBEmpty_elm_builtin')
	{
		x = $elm$core$Dict$toList(x);
		y = $elm$core$Dict$toList(y);
	}
	//*/

	/**/
	if (x.$ < 0)
	{
		x = $elm$core$Dict$toList(x);
		y = $elm$core$Dict$toList(y);
	}
	//*/

	for (var key in x)
	{
		if (!_Utils_eqHelp(x[key], y[key], depth + 1, stack))
		{
			return false;
		}
	}
	return true;
}

var _Utils_equal = F2(_Utils_eq);
var _Utils_notEqual = F2(function(a, b) { return !_Utils_eq(a,b); });



// COMPARISONS

// Code in Generate/JavaScript.hs, Basics.js, and List.js depends on
// the particular integer values assigned to LT, EQ, and GT.

function _Utils_cmp(x, y, ord)
{
	if (typeof x !== 'object')
	{
		return x === y ? /*EQ*/ 0 : x < y ? /*LT*/ -1 : /*GT*/ 1;
	}

	/**_UNUSED/
	if (x instanceof String)
	{
		var a = x.valueOf();
		var b = y.valueOf();
		return a === b ? 0 : a < b ? -1 : 1;
	}
	//*/

	/**/
	if (typeof x.$ === 'undefined')
	//*/
	/**_UNUSED/
	if (x.$[0] === '#')
	//*/
	{
		return (ord = _Utils_cmp(x.a, y.a))
			? ord
			: (ord = _Utils_cmp(x.b, y.b))
				? ord
				: _Utils_cmp(x.c, y.c);
	}

	// traverse conses until end of a list or a mismatch
	for (; x.b && y.b && !(ord = _Utils_cmp(x.a, y.a)); x = x.b, y = y.b) {} // WHILE_CONSES
	return ord || (x.b ? /*GT*/ 1 : y.b ? /*LT*/ -1 : /*EQ*/ 0);
}

var _Utils_lt = F2(function(a, b) { return _Utils_cmp(a, b) < 0; });
var _Utils_le = F2(function(a, b) { return _Utils_cmp(a, b) < 1; });
var _Utils_gt = F2(function(a, b) { return _Utils_cmp(a, b) > 0; });
var _Utils_ge = F2(function(a, b) { return _Utils_cmp(a, b) >= 0; });

var _Utils_compare = F2(function(x, y)
{
	var n = _Utils_cmp(x, y);
	return n < 0 ? $elm$core$Basics$LT : n ? $elm$core$Basics$GT : $elm$core$Basics$EQ;
});


// COMMON VALUES

var _Utils_Tuple0 = 0;
var _Utils_Tuple0_UNUSED = { $: '#0' };

function _Utils_Tuple2(a, b) { return { a: a, b: b }; }
function _Utils_Tuple2_UNUSED(a, b) { return { $: '#2', a: a, b: b }; }

function _Utils_Tuple3(a, b, c) { return { a: a, b: b, c: c }; }
function _Utils_Tuple3_UNUSED(a, b, c) { return { $: '#3', a: a, b: b, c: c }; }

function _Utils_chr(c) { return c; }
function _Utils_chr_UNUSED(c) { return new String(c); }


// RECORDS

function _Utils_update(oldRecord, updatedFields)
{
	var newRecord = {};

	for (var key in oldRecord)
	{
		newRecord[key] = oldRecord[key];
	}

	for (var key in updatedFields)
	{
		newRecord[key] = updatedFields[key];
	}

	return newRecord;
}


// APPEND

var _Utils_append = F2(_Utils_ap);

function _Utils_ap(xs, ys)
{
	// append Strings
	if (typeof xs === 'string')
	{
		return xs + ys;
	}

	// append Lists
	if (!xs.b)
	{
		return ys;
	}
	var root = _List_Cons(xs.a, ys);
	xs = xs.b
	for (var curr = root; xs.b; xs = xs.b) // WHILE_CONS
	{
		curr = curr.b = _List_Cons(xs.a, ys);
	}
	return root;
}



var _List_Nil = { $: 0 };
var _List_Nil_UNUSED = { $: '[]' };

function _List_Cons(hd, tl) { return { $: 1, a: hd, b: tl }; }
function _List_Cons_UNUSED(hd, tl) { return { $: '::', a: hd, b: tl }; }


var _List_cons = F2(_List_Cons);

function _List_fromArray(arr)
{
	var out = _List_Nil;
	for (var i = arr.length; i--; )
	{
		out = _List_Cons(arr[i], out);
	}
	return out;
}

function _List_toArray(xs)
{
	for (var out = []; xs.b; xs = xs.b) // WHILE_CONS
	{
		out.push(xs.a);
	}
	return out;
}

var _List_map2 = F3(function(f, xs, ys)
{
	for (var arr = []; xs.b && ys.b; xs = xs.b, ys = ys.b) // WHILE_CONSES
	{
		arr.push(A2(f, xs.a, ys.a));
	}
	return _List_fromArray(arr);
});

var _List_map3 = F4(function(f, xs, ys, zs)
{
	for (var arr = []; xs.b && ys.b && zs.b; xs = xs.b, ys = ys.b, zs = zs.b) // WHILE_CONSES
	{
		arr.push(A3(f, xs.a, ys.a, zs.a));
	}
	return _List_fromArray(arr);
});

var _List_map4 = F5(function(f, ws, xs, ys, zs)
{
	for (var arr = []; ws.b && xs.b && ys.b && zs.b; ws = ws.b, xs = xs.b, ys = ys.b, zs = zs.b) // WHILE_CONSES
	{
		arr.push(A4(f, ws.a, xs.a, ys.a, zs.a));
	}
	return _List_fromArray(arr);
});

var _List_map5 = F6(function(f, vs, ws, xs, ys, zs)
{
	for (var arr = []; vs.b && ws.b && xs.b && ys.b && zs.b; vs = vs.b, ws = ws.b, xs = xs.b, ys = ys.b, zs = zs.b) // WHILE_CONSES
	{
		arr.push(A5(f, vs.a, ws.a, xs.a, ys.a, zs.a));
	}
	return _List_fromArray(arr);
});

var _List_sortBy = F2(function(f, xs)
{
	return _List_fromArray(_List_toArray(xs).sort(function(a, b) {
		return _Utils_cmp(f(a), f(b));
	}));
});

var _List_sortWith = F2(function(f, xs)
{
	return _List_fromArray(_List_toArray(xs).sort(function(a, b) {
		var ord = A2(f, a, b);
		return ord === $elm$core$Basics$EQ ? 0 : ord === $elm$core$Basics$LT ? -1 : 1;
	}));
});



// MATH

var _Basics_add = F2(function(a, b) { return a + b; });
var _Basics_sub = F2(function(a, b) { return a - b; });
var _Basics_mul = F2(function(a, b) { return a * b; });
var _Basics_fdiv = F2(function(a, b) { return a / b; });
var _Basics_idiv = F2(function(a, b) { return (a / b) | 0; });
var _Basics_pow = F2(Math.pow);

var _Basics_remainderBy = F2(function(b, a) { return a % b; });

// https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/divmodnote-letter.pdf
var _Basics_modBy = F2(function(modulus, x)
{
	var answer = x % modulus;
	return modulus === 0
		? _Debug_crash(11)
		:
	((answer > 0 && modulus < 0) || (answer < 0 && modulus > 0))
		? answer + modulus
		: answer;
});


// TRIGONOMETRY

var _Basics_pi = Math.PI;
var _Basics_e = Math.E;
var _Basics_cos = Math.cos;
var _Basics_sin = Math.sin;
var _Basics_tan = Math.tan;
var _Basics_acos = Math.acos;
var _Basics_asin = Math.asin;
var _Basics_atan = Math.atan;
var _Basics_atan2 = F2(Math.atan2);


// MORE MATH

function _Basics_toFloat(x) { return x; }
function _Basics_truncate(n) { return n | 0; }
function _Basics_isInfinite(n) { return n === Infinity || n === -Infinity; }

var _Basics_ceiling = Math.ceil;
var _Basics_floor = Math.floor;
var _Basics_round = Math.round;
var _Basics_sqrt = Math.sqrt;
var _Basics_log = Math.log;
var _Basics_isNaN = isNaN;


// BOOLEANS

function _Basics_not(bool) { return !bool; }
var _Basics_and = F2(function(a, b) { return a && b; });
var _Basics_or  = F2(function(a, b) { return a || b; });
var _Basics_xor = F2(function(a, b) { return a !== b; });



var _String_cons = F2(function(chr, str)
{
	return chr + str;
});

function _String_uncons(string)
{
	var word = string.charCodeAt(0);
	return !isNaN(word)
		? $elm$core$Maybe$Just(
			0xD800 <= word && word <= 0xDBFF
				? _Utils_Tuple2(_Utils_chr(string[0] + string[1]), string.slice(2))
				: _Utils_Tuple2(_Utils_chr(string[0]), string.slice(1))
		)
		: $elm$core$Maybe$Nothing;
}

var _String_append = F2(function(a, b)
{
	return a + b;
});

function _String_length(str)
{
	return str.length;
}

var _String_map = F2(function(func, string)
{
	var len = string.length;
	var array = new Array(len);
	var i = 0;
	while (i < len)
	{
		var word = string.charCodeAt(i);
		if (0xD800 <= word && word <= 0xDBFF)
		{
			array[i] = func(_Utils_chr(string[i] + string[i+1]));
			i += 2;
			continue;
		}
		array[i] = func(_Utils_chr(string[i]));
		i++;
	}
	return array.join('');
});

var _String_filter = F2(function(isGood, str)
{
	var arr = [];
	var len = str.length;
	var i = 0;
	while (i < len)
	{
		var char = str[i];
		var word = str.charCodeAt(i);
		i++;
		if (0xD800 <= word && word <= 0xDBFF)
		{
			char += str[i];
			i++;
		}

		if (isGood(_Utils_chr(char)))
		{
			arr.push(char);
		}
	}
	return arr.join('');
});

function _String_reverse(str)
{
	var len = str.length;
	var arr = new Array(len);
	var i = 0;
	while (i < len)
	{
		var word = str.charCodeAt(i);
		if (0xD800 <= word && word <= 0xDBFF)
		{
			arr[len - i] = str[i + 1];
			i++;
			arr[len - i] = str[i - 1];
			i++;
		}
		else
		{
			arr[len - i] = str[i];
			i++;
		}
	}
	return arr.join('');
}

var _String_foldl = F3(function(func, state, string)
{
	var len = string.length;
	var i = 0;
	while (i < len)
	{
		var char = string[i];
		var word = string.charCodeAt(i);
		i++;
		if (0xD800 <= word && word <= 0xDBFF)
		{
			char += string[i];
			i++;
		}
		state = A2(func, _Utils_chr(char), state);
	}
	return state;
});

var _String_foldr = F3(function(func, state, string)
{
	var i = string.length;
	while (i--)
	{
		var char = string[i];
		var word = string.charCodeAt(i);
		if (0xDC00 <= word && word <= 0xDFFF)
		{
			i--;
			char = string[i] + char;
		}
		state = A2(func, _Utils_chr(char), state);
	}
	return state;
});

var _String_split = F2(function(sep, str)
{
	return str.split(sep);
});

var _String_join = F2(function(sep, strs)
{
	return strs.join(sep);
});

var _String_slice = F3(function(start, end, str) {
	return str.slice(start, end);
});

function _String_trim(str)
{
	return str.trim();
}

function _String_trimLeft(str)
{
	return str.replace(/^\s+/, '');
}

function _String_trimRight(str)
{
	return str.replace(/\s+$/, '');
}

function _String_words(str)
{
	return _List_fromArray(str.trim().split(/\s+/g));
}

function _String_lines(str)
{
	return _List_fromArray(str.split(/\r\n|\r|\n/g));
}

function _String_toUpper(str)
{
	return str.toUpperCase();
}

function _String_toLower(str)
{
	return str.toLowerCase();
}

var _String_any = F2(function(isGood, string)
{
	var i = string.length;
	while (i--)
	{
		var char = string[i];
		var word = string.charCodeAt(i);
		if (0xDC00 <= word && word <= 0xDFFF)
		{
			i--;
			char = string[i] + char;
		}
		if (isGood(_Utils_chr(char)))
		{
			return true;
		}
	}
	return false;
});

var _String_all = F2(function(isGood, string)
{
	var i = string.length;
	while (i--)
	{
		var char = string[i];
		var word = string.charCodeAt(i);
		if (0xDC00 <= word && word <= 0xDFFF)
		{
			i--;
			char = string[i] + char;
		}
		if (!isGood(_Utils_chr(char)))
		{
			return false;
		}
	}
	return true;
});

var _String_contains = F2(function(sub, str)
{
	return str.indexOf(sub) > -1;
});

var _String_startsWith = F2(function(sub, str)
{
	return str.indexOf(sub) === 0;
});

var _String_endsWith = F2(function(sub, str)
{
	return str.length >= sub.length &&
		str.lastIndexOf(sub) === str.length - sub.length;
});

var _String_indexes = F2(function(sub, str)
{
	var subLen = sub.length;

	if (subLen < 1)
	{
		return _List_Nil;
	}

	var i = 0;
	var is = [];

	while ((i = str.indexOf(sub, i)) > -1)
	{
		is.push(i);
		i = i + subLen;
	}

	return _List_fromArray(is);
});


// TO STRING

function _String_fromNumber(number)
{
	return number + '';
}


// INT CONVERSIONS

function _String_toInt(str)
{
	var total = 0;
	var code0 = str.charCodeAt(0);
	var start = code0 == 0x2B /* + */ || code0 == 0x2D /* - */ ? 1 : 0;

	for (var i = start; i < str.length; ++i)
	{
		var code = str.charCodeAt(i);
		if (code < 0x30 || 0x39 < code)
		{
			return $elm$core$Maybe$Nothing;
		}
		total = 10 * total + code - 0x30;
	}

	return i == start
		? $elm$core$Maybe$Nothing
		: $elm$core$Maybe$Just(code0 == 0x2D ? -total : total);
}


// FLOAT CONVERSIONS

function _String_toFloat(s)
{
	// check if it is a hex, octal, or binary number
	if (s.length === 0 || /[\sxbo]/.test(s))
	{
		return $elm$core$Maybe$Nothing;
	}
	var n = +s;
	// faster isNaN check
	return n === n ? $elm$core$Maybe$Just(n) : $elm$core$Maybe$Nothing;
}

function _String_fromList(chars)
{
	return _List_toArray(chars).join('');
}




function _Char_toCode(char)
{
	var code = char.charCodeAt(0);
	if (0xD800 <= code && code <= 0xDBFF)
	{
		return (code - 0xD800) * 0x400 + char.charCodeAt(1) - 0xDC00 + 0x10000
	}
	return code;
}

function _Char_fromCode(code)
{
	return _Utils_chr(
		(code < 0 || 0x10FFFF < code)
			? '\uFFFD'
			:
		(code <= 0xFFFF)
			? String.fromCharCode(code)
			:
		(code -= 0x10000,
			String.fromCharCode(Math.floor(code / 0x400) + 0xD800, code % 0x400 + 0xDC00)
		)
	);
}

function _Char_toUpper(char)
{
	return _Utils_chr(char.toUpperCase());
}

function _Char_toLower(char)
{
	return _Utils_chr(char.toLowerCase());
}

function _Char_toLocaleUpper(char)
{
	return _Utils_chr(char.toLocaleUpperCase());
}

function _Char_toLocaleLower(char)
{
	return _Utils_chr(char.toLocaleLowerCase());
}



/**_UNUSED/
function _Json_errorToString(error)
{
	return $elm$json$Json$Decode$errorToString(error);
}
//*/


// CORE DECODERS

function _Json_succeed(msg)
{
	return {
		$: 0,
		a: msg
	};
}

function _Json_fail(msg)
{
	return {
		$: 1,
		a: msg
	};
}

function _Json_decodePrim(decoder)
{
	return { $: 2, b: decoder };
}

var _Json_decodeInt = _Json_decodePrim(function(value) {
	return (typeof value !== 'number')
		? _Json_expecting('an INT', value)
		:
	(-2147483647 < value && value < 2147483647 && (value | 0) === value)
		? $elm$core$Result$Ok(value)
		:
	(isFinite(value) && !(value % 1))
		? $elm$core$Result$Ok(value)
		: _Json_expecting('an INT', value);
});

var _Json_decodeBool = _Json_decodePrim(function(value) {
	return (typeof value === 'boolean')
		? $elm$core$Result$Ok(value)
		: _Json_expecting('a BOOL', value);
});

var _Json_decodeFloat = _Json_decodePrim(function(value) {
	return (typeof value === 'number')
		? $elm$core$Result$Ok(value)
		: _Json_expecting('a FLOAT', value);
});

var _Json_decodeValue = _Json_decodePrim(function(value) {
	return $elm$core$Result$Ok(_Json_wrap(value));
});

var _Json_decodeString = _Json_decodePrim(function(value) {
	return (typeof value === 'string')
		? $elm$core$Result$Ok(value)
		: (value instanceof String)
			? $elm$core$Result$Ok(value + '')
			: _Json_expecting('a STRING', value);
});

function _Json_decodeList(decoder) { return { $: 3, b: decoder }; }
function _Json_decodeArray(decoder) { return { $: 4, b: decoder }; }

function _Json_decodeNull(value) { return { $: 5, c: value }; }

var _Json_decodeField = F2(function(field, decoder)
{
	return {
		$: 6,
		d: field,
		b: decoder
	};
});

var _Json_decodeIndex = F2(function(index, decoder)
{
	return {
		$: 7,
		e: index,
		b: decoder
	};
});

function _Json_decodeKeyValuePairs(decoder)
{
	return {
		$: 8,
		b: decoder
	};
}

function _Json_mapMany(f, decoders)
{
	return {
		$: 9,
		f: f,
		g: decoders
	};
}

var _Json_andThen = F2(function(callback, decoder)
{
	return {
		$: 10,
		b: decoder,
		h: callback
	};
});

function _Json_oneOf(decoders)
{
	return {
		$: 11,
		g: decoders
	};
}


// DECODING OBJECTS

var _Json_map1 = F2(function(f, d1)
{
	return _Json_mapMany(f, [d1]);
});

var _Json_map2 = F3(function(f, d1, d2)
{
	return _Json_mapMany(f, [d1, d2]);
});

var _Json_map3 = F4(function(f, d1, d2, d3)
{
	return _Json_mapMany(f, [d1, d2, d3]);
});

var _Json_map4 = F5(function(f, d1, d2, d3, d4)
{
	return _Json_mapMany(f, [d1, d2, d3, d4]);
});

var _Json_map5 = F6(function(f, d1, d2, d3, d4, d5)
{
	return _Json_mapMany(f, [d1, d2, d3, d4, d5]);
});

var _Json_map6 = F7(function(f, d1, d2, d3, d4, d5, d6)
{
	return _Json_mapMany(f, [d1, d2, d3, d4, d5, d6]);
});

var _Json_map7 = F8(function(f, d1, d2, d3, d4, d5, d6, d7)
{
	return _Json_mapMany(f, [d1, d2, d3, d4, d5, d6, d7]);
});

var _Json_map8 = F9(function(f, d1, d2, d3, d4, d5, d6, d7, d8)
{
	return _Json_mapMany(f, [d1, d2, d3, d4, d5, d6, d7, d8]);
});


// DECODE

var _Json_runOnString = F2(function(decoder, string)
{
	try
	{
		var value = JSON.parse(string);
		return _Json_runHelp(decoder, value);
	}
	catch (e)
	{
		return $elm$core$Result$Err(A2($elm$json$Json$Decode$Failure, 'This is not valid JSON! ' + e.message, _Json_wrap(string)));
	}
});

var _Json_run = F2(function(decoder, value)
{
	return _Json_runHelp(decoder, _Json_unwrap(value));
});

function _Json_runHelp(decoder, value)
{
	switch (decoder.$)
	{
		case 2:
			return decoder.b(value);

		case 5:
			return (value === null)
				? $elm$core$Result$Ok(decoder.c)
				: _Json_expecting('null', value);

		case 3:
			if (!_Json_isArray(value))
			{
				return _Json_expecting('a LIST', value);
			}
			return _Json_runArrayDecoder(decoder.b, value, _List_fromArray);

		case 4:
			if (!_Json_isArray(value))
			{
				return _Json_expecting('an ARRAY', value);
			}
			return _Json_runArrayDecoder(decoder.b, value, _Json_toElmArray);

		case 6:
			var field = decoder.d;
			if (typeof value !== 'object' || value === null || !(field in value))
			{
				return _Json_expecting('an OBJECT with a field named `' + field + '`', value);
			}
			var result = _Json_runHelp(decoder.b, value[field]);
			return ($elm$core$Result$isOk(result)) ? result : $elm$core$Result$Err(A2($elm$json$Json$Decode$Field, field, result.a));

		case 7:
			var index = decoder.e;
			if (!_Json_isArray(value))
			{
				return _Json_expecting('an ARRAY', value);
			}
			if (index >= value.length)
			{
				return _Json_expecting('a LONGER array. Need index ' + index + ' but only see ' + value.length + ' entries', value);
			}
			var result = _Json_runHelp(decoder.b, value[index]);
			return ($elm$core$Result$isOk(result)) ? result : $elm$core$Result$Err(A2($elm$json$Json$Decode$Index, index, result.a));

		case 8:
			if (typeof value !== 'object' || value === null || _Json_isArray(value))
			{
				return _Json_expecting('an OBJECT', value);
			}

			var keyValuePairs = _List_Nil;
			// TODO test perf of Object.keys and switch when support is good enough
			for (var key in value)
			{
				if (value.hasOwnProperty(key))
				{
					var result = _Json_runHelp(decoder.b, value[key]);
					if (!$elm$core$Result$isOk(result))
					{
						return $elm$core$Result$Err(A2($elm$json$Json$Decode$Field, key, result.a));
					}
					keyValuePairs = _List_Cons(_Utils_Tuple2(key, result.a), keyValuePairs);
				}
			}
			return $elm$core$Result$Ok($elm$core$List$reverse(keyValuePairs));

		case 9:
			var answer = decoder.f;
			var decoders = decoder.g;
			for (var i = 0; i < decoders.length; i++)
			{
				var result = _Json_runHelp(decoders[i], value);
				if (!$elm$core$Result$isOk(result))
				{
					return result;
				}
				answer = answer(result.a);
			}
			return $elm$core$Result$Ok(answer);

		case 10:
			var result = _Json_runHelp(decoder.b, value);
			return (!$elm$core$Result$isOk(result))
				? result
				: _Json_runHelp(decoder.h(result.a), value);

		case 11:
			var errors = _List_Nil;
			for (var temp = decoder.g; temp.b; temp = temp.b) // WHILE_CONS
			{
				var result = _Json_runHelp(temp.a, value);
				if ($elm$core$Result$isOk(result))
				{
					return result;
				}
				errors = _List_Cons(result.a, errors);
			}
			return $elm$core$Result$Err($elm$json$Json$Decode$OneOf($elm$core$List$reverse(errors)));

		case 1:
			return $elm$core$Result$Err(A2($elm$json$Json$Decode$Failure, decoder.a, _Json_wrap(value)));

		case 0:
			return $elm$core$Result$Ok(decoder.a);
	}
}

function _Json_runArrayDecoder(decoder, value, toElmValue)
{
	var len = value.length;
	var array = new Array(len);
	for (var i = 0; i < len; i++)
	{
		var result = _Json_runHelp(decoder, value[i]);
		if (!$elm$core$Result$isOk(result))
		{
			return $elm$core$Result$Err(A2($elm$json$Json$Decode$Index, i, result.a));
		}
		array[i] = result.a;
	}
	return $elm$core$Result$Ok(toElmValue(array));
}

function _Json_isArray(value)
{
	return Array.isArray(value) || (typeof FileList !== 'undefined' && value instanceof FileList);
}

function _Json_toElmArray(array)
{
	return A2($elm$core$Array$initialize, array.length, function(i) { return array[i]; });
}

function _Json_expecting(type, value)
{
	return $elm$core$Result$Err(A2($elm$json$Json$Decode$Failure, 'Expecting ' + type, _Json_wrap(value)));
}


// EQUALITY

function _Json_equality(x, y)
{
	if (x === y)
	{
		return true;
	}

	if (x.$ !== y.$)
	{
		return false;
	}

	switch (x.$)
	{
		case 0:
		case 1:
			return x.a === y.a;

		case 2:
			return x.b === y.b;

		case 5:
			return x.c === y.c;

		case 3:
		case 4:
		case 8:
			return _Json_equality(x.b, y.b);

		case 6:
			return x.d === y.d && _Json_equality(x.b, y.b);

		case 7:
			return x.e === y.e && _Json_equality(x.b, y.b);

		case 9:
			return x.f === y.f && _Json_listEquality(x.g, y.g);

		case 10:
			return x.h === y.h && _Json_equality(x.b, y.b);

		case 11:
			return _Json_listEquality(x.g, y.g);
	}
}

function _Json_listEquality(aDecoders, bDecoders)
{
	var len = aDecoders.length;
	if (len !== bDecoders.length)
	{
		return false;
	}
	for (var i = 0; i < len; i++)
	{
		if (!_Json_equality(aDecoders[i], bDecoders[i]))
		{
			return false;
		}
	}
	return true;
}


// ENCODE

var _Json_encode = F2(function(indentLevel, value)
{
	return JSON.stringify(_Json_unwrap(value), null, indentLevel) + '';
});

function _Json_wrap_UNUSED(value) { return { $: 0, a: value }; }
function _Json_unwrap_UNUSED(value) { return value.a; }

function _Json_wrap(value) { return value; }
function _Json_unwrap(value) { return value; }

function _Json_emptyArray() { return []; }
function _Json_emptyObject() { return {}; }

var _Json_addField = F3(function(key, value, object)
{
	object[key] = _Json_unwrap(value);
	return object;
});

function _Json_addEntry(func)
{
	return F2(function(entry, array)
	{
		array.push(_Json_unwrap(func(entry)));
		return array;
	});
}

var _Json_encodeNull = _Json_wrap(null);



// TASKS

function _Scheduler_succeed(value)
{
	return {
		$: 0,
		a: value
	};
}

function _Scheduler_fail(error)
{
	return {
		$: 1,
		a: error
	};
}

function _Scheduler_binding(callback)
{
	return {
		$: 2,
		b: callback,
		c: null
	};
}

var _Scheduler_andThen = F2(function(callback, task)
{
	return {
		$: 3,
		b: callback,
		d: task
	};
});

var _Scheduler_onError = F2(function(callback, task)
{
	return {
		$: 4,
		b: callback,
		d: task
	};
});

function _Scheduler_receive(callback)
{
	return {
		$: 5,
		b: callback
	};
}


// PROCESSES

var _Scheduler_guid = 0;

function _Scheduler_rawSpawn(task)
{
	var proc = {
		$: 0,
		e: _Scheduler_guid++,
		f: task,
		g: null,
		h: []
	};

	_Scheduler_enqueue(proc);

	return proc;
}

function _Scheduler_spawn(task)
{
	return _Scheduler_binding(function(callback) {
		callback(_Scheduler_succeed(_Scheduler_rawSpawn(task)));
	});
}

function _Scheduler_rawSend(proc, msg)
{
	proc.h.push(msg);
	_Scheduler_enqueue(proc);
}

var _Scheduler_send = F2(function(proc, msg)
{
	return _Scheduler_binding(function(callback) {
		_Scheduler_rawSend(proc, msg);
		callback(_Scheduler_succeed(_Utils_Tuple0));
	});
});

function _Scheduler_kill(proc)
{
	return _Scheduler_binding(function(callback) {
		var task = proc.f;
		if (task.$ === 2 && task.c)
		{
			task.c();
		}

		proc.f = null;

		callback(_Scheduler_succeed(_Utils_Tuple0));
	});
}


/* STEP PROCESSES

type alias Process =
  { $ : tag
  , id : unique_id
  , root : Task
  , stack : null | { $: SUCCEED | FAIL, a: callback, b: stack }
  , mailbox : [msg]
  }

*/


var _Scheduler_working = false;
var _Scheduler_queue = [];


function _Scheduler_enqueue(proc)
{
	_Scheduler_queue.push(proc);
	if (_Scheduler_working)
	{
		return;
	}
	_Scheduler_working = true;
	while (proc = _Scheduler_queue.shift())
	{
		_Scheduler_step(proc);
	}
	_Scheduler_working = false;
}


function _Scheduler_step(proc)
{
	while (proc.f)
	{
		var rootTag = proc.f.$;
		if (rootTag === 0 || rootTag === 1)
		{
			while (proc.g && proc.g.$ !== rootTag)
			{
				proc.g = proc.g.i;
			}
			if (!proc.g)
			{
				return;
			}
			proc.f = proc.g.b(proc.f.a);
			proc.g = proc.g.i;
		}
		else if (rootTag === 2)
		{
			proc.f.c = proc.f.b(function(newRoot) {
				proc.f = newRoot;
				_Scheduler_enqueue(proc);
			});
			return;
		}
		else if (rootTag === 5)
		{
			if (proc.h.length === 0)
			{
				return;
			}
			proc.f = proc.f.b(proc.h.shift());
		}
		else // if (rootTag === 3 || rootTag === 4)
		{
			proc.g = {
				$: rootTag === 3 ? 0 : 1,
				b: proc.f.b,
				i: proc.g
			};
			proc.f = proc.f.d;
		}
	}
}



function _Process_sleep(time)
{
	return _Scheduler_binding(function(callback) {
		var id = setTimeout(function() {
			callback(_Scheduler_succeed(_Utils_Tuple0));
		}, time);

		return function() { clearTimeout(id); };
	});
}




// PROGRAMS


var _Platform_worker = F4(function(impl, flagDecoder, debugMetadata, args)
{
	return _Platform_initialize(
		flagDecoder,
		args,
		impl.j8,
		impl.kC,
		impl.lf,
		function() { return function() {} }
	);
});



// INITIALIZE A PROGRAM


function _Platform_initialize(flagDecoder, args, init, update, subscriptions, stepperBuilder)
{
	var result = A2(_Json_run, flagDecoder, _Json_wrap(args ? args['flags'] : undefined));
	$elm$core$Result$isOk(result) || _Debug_crash(2 /**_UNUSED/, _Json_errorToString(result.a) /**/);
	var managers = {};
	var initPair = init(result.a);
	var model = initPair.a;
	var stepper = stepperBuilder(sendToApp, model);
	var ports = _Platform_setupEffects(managers, sendToApp);

	function sendToApp(msg, viewMetadata)
	{
		var pair = A2(update, msg, model);
		stepper(model = pair.a, viewMetadata);
		_Platform_enqueueEffects(managers, pair.b, subscriptions(model));
	}

	_Platform_enqueueEffects(managers, initPair.b, subscriptions(model));

	return ports ? { ports: ports } : {};
}



// TRACK PRELOADS
//
// This is used by code in elm/browser and elm/http
// to register any HTTP requests that are triggered by init.
//


var _Platform_preload;


function _Platform_registerPreload(url)
{
	_Platform_preload.add(url);
}



// EFFECT MANAGERS


var _Platform_effectManagers = {};


function _Platform_setupEffects(managers, sendToApp)
{
	var ports;

	// setup all necessary effect managers
	for (var key in _Platform_effectManagers)
	{
		var manager = _Platform_effectManagers[key];

		if (manager.a)
		{
			ports = ports || {};
			ports[key] = manager.a(key, sendToApp);
		}

		managers[key] = _Platform_instantiateManager(manager, sendToApp);
	}

	return ports;
}


function _Platform_createManager(init, onEffects, onSelfMsg, cmdMap, subMap)
{
	return {
		b: init,
		c: onEffects,
		d: onSelfMsg,
		e: cmdMap,
		f: subMap
	};
}


function _Platform_instantiateManager(info, sendToApp)
{
	var router = {
		g: sendToApp,
		h: undefined
	};

	var onEffects = info.c;
	var onSelfMsg = info.d;
	var cmdMap = info.e;
	var subMap = info.f;

	function loop(state)
	{
		return A2(_Scheduler_andThen, loop, _Scheduler_receive(function(msg)
		{
			var value = msg.a;

			if (msg.$ === 0)
			{
				return A3(onSelfMsg, router, value, state);
			}

			return cmdMap && subMap
				? A4(onEffects, router, value.i, value.j, state)
				: A3(onEffects, router, cmdMap ? value.i : value.j, state);
		}));
	}

	return router.h = _Scheduler_rawSpawn(A2(_Scheduler_andThen, loop, info.b));
}



// ROUTING


var _Platform_sendToApp = F2(function(router, msg)
{
	return _Scheduler_binding(function(callback)
	{
		router.g(msg);
		callback(_Scheduler_succeed(_Utils_Tuple0));
	});
});


var _Platform_sendToSelf = F2(function(router, msg)
{
	return A2(_Scheduler_send, router.h, {
		$: 0,
		a: msg
	});
});



// BAGS


function _Platform_leaf(home)
{
	return function(value)
	{
		return {
			$: 1,
			k: home,
			l: value
		};
	};
}


function _Platform_batch(list)
{
	return {
		$: 2,
		m: list
	};
}


var _Platform_map = F2(function(tagger, bag)
{
	return {
		$: 3,
		n: tagger,
		o: bag
	}
});



// PIPE BAGS INTO EFFECT MANAGERS
//
// Effects must be queued!
//
// Say your init contains a synchronous command, like Time.now or Time.here
//
//   - This will produce a batch of effects (FX_1)
//   - The synchronous task triggers the subsequent `update` call
//   - This will produce a batch of effects (FX_2)
//
// If we just start dispatching FX_2, subscriptions from FX_2 can be processed
// before subscriptions from FX_1. No good! Earlier versions of this code had
// this problem, leading to these reports:
//
//   https://github.com/elm/core/issues/980
//   https://github.com/elm/core/pull/981
//   https://github.com/elm/compiler/issues/1776
//
// The queue is necessary to avoid ordering issues for synchronous commands.


// Why use true/false here? Why not just check the length of the queue?
// The goal is to detect "are we currently dispatching effects?" If we
// are, we need to bail and let the ongoing while loop handle things.
//
// Now say the queue has 1 element. When we dequeue the final element,
// the queue will be empty, but we are still actively dispatching effects.
// So you could get queue jumping in a really tricky category of cases.
//
var _Platform_effectsQueue = [];
var _Platform_effectsActive = false;


function _Platform_enqueueEffects(managers, cmdBag, subBag)
{
	_Platform_effectsQueue.push({ p: managers, q: cmdBag, r: subBag });

	if (_Platform_effectsActive) return;

	_Platform_effectsActive = true;
	for (var fx; fx = _Platform_effectsQueue.shift(); )
	{
		_Platform_dispatchEffects(fx.p, fx.q, fx.r);
	}
	_Platform_effectsActive = false;
}


function _Platform_dispatchEffects(managers, cmdBag, subBag)
{
	var effectsDict = {};
	_Platform_gatherEffects(true, cmdBag, effectsDict, null);
	_Platform_gatherEffects(false, subBag, effectsDict, null);

	for (var home in managers)
	{
		_Scheduler_rawSend(managers[home], {
			$: 'fx',
			a: effectsDict[home] || { i: _List_Nil, j: _List_Nil }
		});
	}
}


function _Platform_gatherEffects(isCmd, bag, effectsDict, taggers)
{
	switch (bag.$)
	{
		case 1:
			var home = bag.k;
			var effect = _Platform_toEffect(isCmd, home, taggers, bag.l);
			effectsDict[home] = _Platform_insert(isCmd, effect, effectsDict[home]);
			return;

		case 2:
			for (var list = bag.m; list.b; list = list.b) // WHILE_CONS
			{
				_Platform_gatherEffects(isCmd, list.a, effectsDict, taggers);
			}
			return;

		case 3:
			_Platform_gatherEffects(isCmd, bag.o, effectsDict, {
				s: bag.n,
				t: taggers
			});
			return;
	}
}


function _Platform_toEffect(isCmd, home, taggers, value)
{
	function applyTaggers(x)
	{
		for (var temp = taggers; temp; temp = temp.t)
		{
			x = temp.s(x);
		}
		return x;
	}

	var map = isCmd
		? _Platform_effectManagers[home].e
		: _Platform_effectManagers[home].f;

	return A2(map, applyTaggers, value)
}


function _Platform_insert(isCmd, newEffect, effects)
{
	effects = effects || { i: _List_Nil, j: _List_Nil };

	isCmd
		? (effects.i = _List_Cons(newEffect, effects.i))
		: (effects.j = _List_Cons(newEffect, effects.j));

	return effects;
}



// PORTS


function _Platform_checkPortName(name)
{
	if (_Platform_effectManagers[name])
	{
		_Debug_crash(3, name)
	}
}



// OUTGOING PORTS


function _Platform_outgoingPort(name, converter)
{
	_Platform_checkPortName(name);
	_Platform_effectManagers[name] = {
		e: _Platform_outgoingPortMap,
		u: converter,
		a: _Platform_setupOutgoingPort
	};
	return _Platform_leaf(name);
}


var _Platform_outgoingPortMap = F2(function(tagger, value) { return value; });


function _Platform_setupOutgoingPort(name)
{
	var subs = [];
	var converter = _Platform_effectManagers[name].u;

	// CREATE MANAGER

	var init = _Process_sleep(0);

	_Platform_effectManagers[name].b = init;
	_Platform_effectManagers[name].c = F3(function(router, cmdList, state)
	{
		for ( ; cmdList.b; cmdList = cmdList.b) // WHILE_CONS
		{
			// grab a separate reference to subs in case unsubscribe is called
			var currentSubs = subs;
			var value = _Json_unwrap(converter(cmdList.a));
			for (var i = 0; i < currentSubs.length; i++)
			{
				currentSubs[i](value);
			}
		}
		return init;
	});

	// PUBLIC API

	function subscribe(callback)
	{
		subs.push(callback);
	}

	function unsubscribe(callback)
	{
		// copy subs into a new array in case unsubscribe is called within a
		// subscribed callback
		subs = subs.slice();
		var index = subs.indexOf(callback);
		if (index >= 0)
		{
			subs.splice(index, 1);
		}
	}

	return {
		subscribe: subscribe,
		unsubscribe: unsubscribe
	};
}



// INCOMING PORTS


function _Platform_incomingPort(name, converter)
{
	_Platform_checkPortName(name);
	_Platform_effectManagers[name] = {
		f: _Platform_incomingPortMap,
		u: converter,
		a: _Platform_setupIncomingPort
	};
	return _Platform_leaf(name);
}


var _Platform_incomingPortMap = F2(function(tagger, finalTagger)
{
	return function(value)
	{
		return tagger(finalTagger(value));
	};
});


function _Platform_setupIncomingPort(name, sendToApp)
{
	var subs = _List_Nil;
	var converter = _Platform_effectManagers[name].u;

	// CREATE MANAGER

	var init = _Scheduler_succeed(null);

	_Platform_effectManagers[name].b = init;
	_Platform_effectManagers[name].c = F3(function(router, subList, state)
	{
		subs = subList;
		return init;
	});

	// PUBLIC API

	function send(incomingValue)
	{
		var result = A2(_Json_run, converter, _Json_wrap(incomingValue));

		$elm$core$Result$isOk(result) || _Debug_crash(4, name, result.a);

		var value = result.a;
		for (var temp = subs; temp.b; temp = temp.b) // WHILE_CONS
		{
			sendToApp(temp.a(value));
		}
	}

	return { send: send };
}



// EXPORT ELM MODULES
//
// Have DEBUG and PROD versions so that we can (1) give nicer errors in
// debug mode and (2) not pay for the bits needed for that in prod mode.
//


function _Platform_export(exports)
{
	scope['Elm']
		? _Platform_mergeExportsProd(scope['Elm'], exports)
		: scope['Elm'] = exports;
}


function _Platform_mergeExportsProd(obj, exports)
{
	for (var name in exports)
	{
		(name in obj)
			? (name == 'init')
				? _Debug_crash(6)
				: _Platform_mergeExportsProd(obj[name], exports[name])
			: (obj[name] = exports[name]);
	}
}


function _Platform_export_UNUSED(exports)
{
	scope['Elm']
		? _Platform_mergeExportsDebug('Elm', scope['Elm'], exports)
		: scope['Elm'] = exports;
}


function _Platform_mergeExportsDebug(moduleName, obj, exports)
{
	for (var name in exports)
	{
		(name in obj)
			? (name == 'init')
				? _Debug_crash(6, moduleName)
				: _Platform_mergeExportsDebug(moduleName + '.' + name, obj[name], exports[name])
			: (obj[name] = exports[name]);
	}
}




// HELPERS


var _VirtualDom_divertHrefToApp;

var _VirtualDom_doc = typeof document !== 'undefined' ? document : {};


function _VirtualDom_appendChild(parent, child)
{
	parent.appendChild(child);
}

var _VirtualDom_init = F4(function(virtualNode, flagDecoder, debugMetadata, args)
{
	// NOTE: this function needs _Platform_export available to work

	/**/
	var node = args['node'];
	//*/
	/**_UNUSED/
	var node = args && args['node'] ? args['node'] : _Debug_crash(0);
	//*/

	node.parentNode.replaceChild(
		_VirtualDom_render(virtualNode, function() {}),
		node
	);

	return {};
});



// TEXT


function _VirtualDom_text(string)
{
	return {
		$: 0,
		a: string
	};
}



// NODE


var _VirtualDom_nodeNS = F2(function(namespace, tag)
{
	return F2(function(factList, kidList)
	{
		for (var kids = [], descendantsCount = 0; kidList.b; kidList = kidList.b) // WHILE_CONS
		{
			var kid = kidList.a;
			descendantsCount += (kid.b || 0);
			kids.push(kid);
		}
		descendantsCount += kids.length;

		return {
			$: 1,
			c: tag,
			d: _VirtualDom_organizeFacts(factList),
			e: kids,
			f: namespace,
			b: descendantsCount
		};
	});
});


var _VirtualDom_node = _VirtualDom_nodeNS(undefined);



// KEYED NODE


var _VirtualDom_keyedNodeNS = F2(function(namespace, tag)
{
	return F2(function(factList, kidList)
	{
		for (var kids = [], descendantsCount = 0; kidList.b; kidList = kidList.b) // WHILE_CONS
		{
			var kid = kidList.a;
			descendantsCount += (kid.b.b || 0);
			kids.push(kid);
		}
		descendantsCount += kids.length;

		return {
			$: 2,
			c: tag,
			d: _VirtualDom_organizeFacts(factList),
			e: kids,
			f: namespace,
			b: descendantsCount
		};
	});
});


var _VirtualDom_keyedNode = _VirtualDom_keyedNodeNS(undefined);



// CUSTOM


function _VirtualDom_custom(factList, model, render, diff)
{
	return {
		$: 3,
		d: _VirtualDom_organizeFacts(factList),
		g: model,
		h: render,
		i: diff
	};
}



// MAP


var _VirtualDom_map = F2(function(tagger, node)
{
	return {
		$: 4,
		j: tagger,
		k: node,
		b: 1 + (node.b || 0)
	};
});



// LAZY


function _VirtualDom_thunk(refs, thunk)
{
	return {
		$: 5,
		l: refs,
		m: thunk,
		k: undefined
	};
}

var _VirtualDom_lazy = F2(function(func, a)
{
	return _VirtualDom_thunk([func, a], function() {
		return func(a);
	});
});

var _VirtualDom_lazy2 = F3(function(func, a, b)
{
	return _VirtualDom_thunk([func, a, b], function() {
		return A2(func, a, b);
	});
});

var _VirtualDom_lazy3 = F4(function(func, a, b, c)
{
	return _VirtualDom_thunk([func, a, b, c], function() {
		return A3(func, a, b, c);
	});
});

var _VirtualDom_lazy4 = F5(function(func, a, b, c, d)
{
	return _VirtualDom_thunk([func, a, b, c, d], function() {
		return A4(func, a, b, c, d);
	});
});

var _VirtualDom_lazy5 = F6(function(func, a, b, c, d, e)
{
	return _VirtualDom_thunk([func, a, b, c, d, e], function() {
		return A5(func, a, b, c, d, e);
	});
});

var _VirtualDom_lazy6 = F7(function(func, a, b, c, d, e, f)
{
	return _VirtualDom_thunk([func, a, b, c, d, e, f], function() {
		return A6(func, a, b, c, d, e, f);
	});
});

var _VirtualDom_lazy7 = F8(function(func, a, b, c, d, e, f, g)
{
	return _VirtualDom_thunk([func, a, b, c, d, e, f, g], function() {
		return A7(func, a, b, c, d, e, f, g);
	});
});

var _VirtualDom_lazy8 = F9(function(func, a, b, c, d, e, f, g, h)
{
	return _VirtualDom_thunk([func, a, b, c, d, e, f, g, h], function() {
		return A8(func, a, b, c, d, e, f, g, h);
	});
});



// FACTS


var _VirtualDom_on = F2(function(key, handler)
{
	return {
		$: 'a0',
		n: key,
		o: handler
	};
});
var _VirtualDom_style = F2(function(key, value)
{
	return {
		$: 'a1',
		n: key,
		o: value
	};
});
var _VirtualDom_property = F2(function(key, value)
{
	return {
		$: 'a2',
		n: key,
		o: value
	};
});
var _VirtualDom_attribute = F2(function(key, value)
{
	return {
		$: 'a3',
		n: key,
		o: value
	};
});
var _VirtualDom_attributeNS = F3(function(namespace, key, value)
{
	return {
		$: 'a4',
		n: key,
		o: { f: namespace, o: value }
	};
});



// XSS ATTACK VECTOR CHECKS


function _VirtualDom_noScript(tag)
{
	return tag == 'script' ? 'p' : tag;
}

function _VirtualDom_noOnOrFormAction(key)
{
	return /^(on|formAction$)/i.test(key) ? 'data-' + key : key;
}

function _VirtualDom_noInnerHtmlOrFormAction(key)
{
	return key == 'innerHTML' || key == 'formAction' ? 'data-' + key : key;
}

function _VirtualDom_noJavaScriptUri(value)
{
	return /^javascript:/i.test(value.replace(/\s/g,'')) ? '' : value;
}

function _VirtualDom_noJavaScriptUri_UNUSED(value)
{
	return /^javascript:/i.test(value.replace(/\s/g,''))
		? 'javascript:alert("This is an XSS vector. Please use ports or web components instead.")'
		: value;
}

function _VirtualDom_noJavaScriptOrHtmlUri(value)
{
	return /^\s*(javascript:|data:text\/html)/i.test(value) ? '' : value;
}

function _VirtualDom_noJavaScriptOrHtmlUri_UNUSED(value)
{
	return /^\s*(javascript:|data:text\/html)/i.test(value)
		? 'javascript:alert("This is an XSS vector. Please use ports or web components instead.")'
		: value;
}



// MAP FACTS


var _VirtualDom_mapAttribute = F2(function(func, attr)
{
	return (attr.$ === 'a0')
		? A2(_VirtualDom_on, attr.n, _VirtualDom_mapHandler(func, attr.o))
		: attr;
});

function _VirtualDom_mapHandler(func, handler)
{
	var tag = $elm$virtual_dom$VirtualDom$toHandlerInt(handler);

	// 0 = Normal
	// 1 = MayStopPropagation
	// 2 = MayPreventDefault
	// 3 = Custom

	return {
		$: handler.$,
		a:
			!tag
				? A2($elm$json$Json$Decode$map, func, handler.a)
				:
			A3($elm$json$Json$Decode$map2,
				tag < 3
					? _VirtualDom_mapEventTuple
					: _VirtualDom_mapEventRecord,
				$elm$json$Json$Decode$succeed(func),
				handler.a
			)
	};
}

var _VirtualDom_mapEventTuple = F2(function(func, tuple)
{
	return _Utils_Tuple2(func(tuple.a), tuple.b);
});

var _VirtualDom_mapEventRecord = F2(function(func, record)
{
	return {
		eA: func(record.eA),
		gy: record.gy,
		gi: record.gi
	}
});



// ORGANIZE FACTS


function _VirtualDom_organizeFacts(factList)
{
	for (var facts = {}; factList.b; factList = factList.b) // WHILE_CONS
	{
		var entry = factList.a;

		var tag = entry.$;
		var key = entry.n;
		var value = entry.o;

		if (tag === 'a2')
		{
			(key === 'className')
				? _VirtualDom_addClass(facts, key, _Json_unwrap(value))
				: facts[key] = _Json_unwrap(value);

			continue;
		}

		var subFacts = facts[tag] || (facts[tag] = {});
		(tag === 'a3' && key === 'class')
			? _VirtualDom_addClass(subFacts, key, value)
			: subFacts[key] = value;
	}

	return facts;
}

function _VirtualDom_addClass(object, key, newClass)
{
	var classes = object[key];
	object[key] = classes ? classes + ' ' + newClass : newClass;
}



// RENDER


function _VirtualDom_render(vNode, eventNode)
{
	var tag = vNode.$;

	if (tag === 5)
	{
		return _VirtualDom_render(vNode.k || (vNode.k = vNode.m()), eventNode);
	}

	if (tag === 0)
	{
		return _VirtualDom_doc.createTextNode(vNode.a);
	}

	if (tag === 4)
	{
		var subNode = vNode.k;
		var tagger = vNode.j;

		while (subNode.$ === 4)
		{
			typeof tagger !== 'object'
				? tagger = [tagger, subNode.j]
				: tagger.push(subNode.j);

			subNode = subNode.k;
		}

		var subEventRoot = { j: tagger, p: eventNode };
		var domNode = _VirtualDom_render(subNode, subEventRoot);
		domNode.elm_event_node_ref = subEventRoot;
		return domNode;
	}

	if (tag === 3)
	{
		var domNode = vNode.h(vNode.g);
		_VirtualDom_applyFacts(domNode, eventNode, vNode.d);
		return domNode;
	}

	// at this point `tag` must be 1 or 2

	var domNode = vNode.f
		? _VirtualDom_doc.createElementNS(vNode.f, vNode.c)
		: _VirtualDom_doc.createElement(vNode.c);

	if (_VirtualDom_divertHrefToApp && vNode.c == 'a')
	{
		domNode.addEventListener('click', _VirtualDom_divertHrefToApp(domNode));
	}

	_VirtualDom_applyFacts(domNode, eventNode, vNode.d);

	for (var kids = vNode.e, i = 0; i < kids.length; i++)
	{
		_VirtualDom_appendChild(domNode, _VirtualDom_render(tag === 1 ? kids[i] : kids[i].b, eventNode));
	}

	return domNode;
}



// APPLY FACTS


function _VirtualDom_applyFacts(domNode, eventNode, facts)
{
	for (var key in facts)
	{
		var value = facts[key];

		key === 'a1'
			? _VirtualDom_applyStyles(domNode, value)
			:
		key === 'a0'
			? _VirtualDom_applyEvents(domNode, eventNode, value)
			:
		key === 'a3'
			? _VirtualDom_applyAttrs(domNode, value)
			:
		key === 'a4'
			? _VirtualDom_applyAttrsNS(domNode, value)
			:
		((key !== 'value' && key !== 'checked') || domNode[key] !== value) && (domNode[key] = value);
	}
}



// APPLY STYLES


function _VirtualDom_applyStyles(domNode, styles)
{
	var domNodeStyle = domNode.style;

	for (var key in styles)
	{
		domNodeStyle[key] = styles[key];
	}
}



// APPLY ATTRS


function _VirtualDom_applyAttrs(domNode, attrs)
{
	for (var key in attrs)
	{
		var value = attrs[key];
		typeof value !== 'undefined'
			? domNode.setAttribute(key, value)
			: domNode.removeAttribute(key);
	}
}



// APPLY NAMESPACED ATTRS


function _VirtualDom_applyAttrsNS(domNode, nsAttrs)
{
	for (var key in nsAttrs)
	{
		var pair = nsAttrs[key];
		var namespace = pair.f;
		var value = pair.o;

		typeof value !== 'undefined'
			? domNode.setAttributeNS(namespace, key, value)
			: domNode.removeAttributeNS(namespace, key);
	}
}



// APPLY EVENTS


function _VirtualDom_applyEvents(domNode, eventNode, events)
{
	var allCallbacks = domNode.elmFs || (domNode.elmFs = {});

	for (var key in events)
	{
		var newHandler = events[key];
		var oldCallback = allCallbacks[key];

		if (!newHandler)
		{
			domNode.removeEventListener(key, oldCallback);
			allCallbacks[key] = undefined;
			continue;
		}

		if (oldCallback)
		{
			var oldHandler = oldCallback.q;
			if (oldHandler.$ === newHandler.$)
			{
				oldCallback.q = newHandler;
				continue;
			}
			domNode.removeEventListener(key, oldCallback);
		}

		oldCallback = _VirtualDom_makeCallback(eventNode, newHandler);
		domNode.addEventListener(key, oldCallback,
			_VirtualDom_passiveSupported
			&& { passive: $elm$virtual_dom$VirtualDom$toHandlerInt(newHandler) < 2 }
		);
		allCallbacks[key] = oldCallback;
	}
}



// PASSIVE EVENTS


var _VirtualDom_passiveSupported;

try
{
	window.addEventListener('t', null, Object.defineProperty({}, 'passive', {
		get: function() { _VirtualDom_passiveSupported = true; }
	}));
}
catch(e) {}



// EVENT HANDLERS


function _VirtualDom_makeCallback(eventNode, initialHandler)
{
	function callback(event)
	{
		var handler = callback.q;
		var result = _Json_runHelp(handler.a, event);

		if (!$elm$core$Result$isOk(result))
		{
			return;
		}

		var tag = $elm$virtual_dom$VirtualDom$toHandlerInt(handler);

		// 0 = Normal
		// 1 = MayStopPropagation
		// 2 = MayPreventDefault
		// 3 = Custom

		var value = result.a;
		var message = !tag ? value : tag < 3 ? value.a : value.eA;
		var stopPropagation = tag == 1 ? value.b : tag == 3 && value.gy;
		var currentEventNode = (
			stopPropagation && event.stopPropagation(),
			(tag == 2 ? value.b : tag == 3 && value.gi) && event.preventDefault(),
			eventNode
		);
		var tagger;
		var i;
		while (tagger = currentEventNode.j)
		{
			if (typeof tagger == 'function')
			{
				message = tagger(message);
			}
			else
			{
				for (var i = tagger.length; i--; )
				{
					message = tagger[i](message);
				}
			}
			currentEventNode = currentEventNode.p;
		}
		currentEventNode(message, stopPropagation); // stopPropagation implies isSync
	}

	callback.q = initialHandler;

	return callback;
}

function _VirtualDom_equalEvents(x, y)
{
	return x.$ == y.$ && _Json_equality(x.a, y.a);
}



// DIFF


// TODO: Should we do patches like in iOS?
//
// type Patch
//   = At Int Patch
//   | Batch (List Patch)
//   | Change ...
//
// How could it not be better?
//
function _VirtualDom_diff(x, y)
{
	var patches = [];
	_VirtualDom_diffHelp(x, y, patches, 0);
	return patches;
}


function _VirtualDom_pushPatch(patches, type, index, data)
{
	var patch = {
		$: type,
		r: index,
		s: data,
		t: undefined,
		u: undefined
	};
	patches.push(patch);
	return patch;
}


function _VirtualDom_diffHelp(x, y, patches, index)
{
	if (x === y)
	{
		return;
	}

	var xType = x.$;
	var yType = y.$;

	// Bail if you run into different types of nodes. Implies that the
	// structure has changed significantly and it's not worth a diff.
	if (xType !== yType)
	{
		if (xType === 1 && yType === 2)
		{
			y = _VirtualDom_dekey(y);
			yType = 1;
		}
		else
		{
			_VirtualDom_pushPatch(patches, 0, index, y);
			return;
		}
	}

	// Now we know that both nodes are the same $.
	switch (yType)
	{
		case 5:
			var xRefs = x.l;
			var yRefs = y.l;
			var i = xRefs.length;
			var same = i === yRefs.length;
			while (same && i--)
			{
				same = xRefs[i] === yRefs[i];
			}
			if (same)
			{
				y.k = x.k;
				return;
			}
			y.k = y.m();
			var subPatches = [];
			_VirtualDom_diffHelp(x.k, y.k, subPatches, 0);
			subPatches.length > 0 && _VirtualDom_pushPatch(patches, 1, index, subPatches);
			return;

		case 4:
			// gather nested taggers
			var xTaggers = x.j;
			var yTaggers = y.j;
			var nesting = false;

			var xSubNode = x.k;
			while (xSubNode.$ === 4)
			{
				nesting = true;

				typeof xTaggers !== 'object'
					? xTaggers = [xTaggers, xSubNode.j]
					: xTaggers.push(xSubNode.j);

				xSubNode = xSubNode.k;
			}

			var ySubNode = y.k;
			while (ySubNode.$ === 4)
			{
				nesting = true;

				typeof yTaggers !== 'object'
					? yTaggers = [yTaggers, ySubNode.j]
					: yTaggers.push(ySubNode.j);

				ySubNode = ySubNode.k;
			}

			// Just bail if different numbers of taggers. This implies the
			// structure of the virtual DOM has changed.
			if (nesting && xTaggers.length !== yTaggers.length)
			{
				_VirtualDom_pushPatch(patches, 0, index, y);
				return;
			}

			// check if taggers are "the same"
			if (nesting ? !_VirtualDom_pairwiseRefEqual(xTaggers, yTaggers) : xTaggers !== yTaggers)
			{
				_VirtualDom_pushPatch(patches, 2, index, yTaggers);
			}

			// diff everything below the taggers
			_VirtualDom_diffHelp(xSubNode, ySubNode, patches, index + 1);
			return;

		case 0:
			if (x.a !== y.a)
			{
				_VirtualDom_pushPatch(patches, 3, index, y.a);
			}
			return;

		case 1:
			_VirtualDom_diffNodes(x, y, patches, index, _VirtualDom_diffKids);
			return;

		case 2:
			_VirtualDom_diffNodes(x, y, patches, index, _VirtualDom_diffKeyedKids);
			return;

		case 3:
			if (x.h !== y.h)
			{
				_VirtualDom_pushPatch(patches, 0, index, y);
				return;
			}

			var factsDiff = _VirtualDom_diffFacts(x.d, y.d);
			factsDiff && _VirtualDom_pushPatch(patches, 4, index, factsDiff);

			var patch = y.i(x.g, y.g);
			patch && _VirtualDom_pushPatch(patches, 5, index, patch);

			return;
	}
}

// assumes the incoming arrays are the same length
function _VirtualDom_pairwiseRefEqual(as, bs)
{
	for (var i = 0; i < as.length; i++)
	{
		if (as[i] !== bs[i])
		{
			return false;
		}
	}

	return true;
}

function _VirtualDom_diffNodes(x, y, patches, index, diffKids)
{
	// Bail if obvious indicators have changed. Implies more serious
	// structural changes such that it's not worth it to diff.
	if (x.c !== y.c || x.f !== y.f)
	{
		_VirtualDom_pushPatch(patches, 0, index, y);
		return;
	}

	var factsDiff = _VirtualDom_diffFacts(x.d, y.d);
	factsDiff && _VirtualDom_pushPatch(patches, 4, index, factsDiff);

	diffKids(x, y, patches, index);
}



// DIFF FACTS


// TODO Instead of creating a new diff object, it's possible to just test if
// there *is* a diff. During the actual patch, do the diff again and make the
// modifications directly. This way, there's no new allocations. Worth it?
function _VirtualDom_diffFacts(x, y, category)
{
	var diff;

	// look for changes and removals
	for (var xKey in x)
	{
		if (xKey === 'a1' || xKey === 'a0' || xKey === 'a3' || xKey === 'a4')
		{
			var subDiff = _VirtualDom_diffFacts(x[xKey], y[xKey] || {}, xKey);
			if (subDiff)
			{
				diff = diff || {};
				diff[xKey] = subDiff;
			}
			continue;
		}

		// remove if not in the new facts
		if (!(xKey in y))
		{
			diff = diff || {};
			diff[xKey] =
				!category
					? (typeof x[xKey] === 'string' ? '' : null)
					:
				(category === 'a1')
					? ''
					:
				(category === 'a0' || category === 'a3')
					? undefined
					:
				{ f: x[xKey].f, o: undefined };

			continue;
		}

		var xValue = x[xKey];
		var yValue = y[xKey];

		// reference equal, so don't worry about it
		if (xValue === yValue && xKey !== 'value' && xKey !== 'checked'
			|| category === 'a0' && _VirtualDom_equalEvents(xValue, yValue))
		{
			continue;
		}

		diff = diff || {};
		diff[xKey] = yValue;
	}

	// add new stuff
	for (var yKey in y)
	{
		if (!(yKey in x))
		{
			diff = diff || {};
			diff[yKey] = y[yKey];
		}
	}

	return diff;
}



// DIFF KIDS


function _VirtualDom_diffKids(xParent, yParent, patches, index)
{
	var xKids = xParent.e;
	var yKids = yParent.e;

	var xLen = xKids.length;
	var yLen = yKids.length;

	// FIGURE OUT IF THERE ARE INSERTS OR REMOVALS

	if (xLen > yLen)
	{
		_VirtualDom_pushPatch(patches, 6, index, {
			v: yLen,
			i: xLen - yLen
		});
	}
	else if (xLen < yLen)
	{
		_VirtualDom_pushPatch(patches, 7, index, {
			v: xLen,
			e: yKids
		});
	}

	// PAIRWISE DIFF EVERYTHING ELSE

	for (var minLen = xLen < yLen ? xLen : yLen, i = 0; i < minLen; i++)
	{
		var xKid = xKids[i];
		_VirtualDom_diffHelp(xKid, yKids[i], patches, ++index);
		index += xKid.b || 0;
	}
}



// KEYED DIFF


function _VirtualDom_diffKeyedKids(xParent, yParent, patches, rootIndex)
{
	var localPatches = [];

	var changes = {}; // Dict String Entry
	var inserts = []; // Array { index : Int, entry : Entry }
	// type Entry = { tag : String, vnode : VNode, index : Int, data : _ }

	var xKids = xParent.e;
	var yKids = yParent.e;
	var xLen = xKids.length;
	var yLen = yKids.length;
	var xIndex = 0;
	var yIndex = 0;

	var index = rootIndex;

	while (xIndex < xLen && yIndex < yLen)
	{
		var x = xKids[xIndex];
		var y = yKids[yIndex];

		var xKey = x.a;
		var yKey = y.a;
		var xNode = x.b;
		var yNode = y.b;

		var newMatch = undefined;
		var oldMatch = undefined;

		// check if keys match

		if (xKey === yKey)
		{
			index++;
			_VirtualDom_diffHelp(xNode, yNode, localPatches, index);
			index += xNode.b || 0;

			xIndex++;
			yIndex++;
			continue;
		}

		// look ahead 1 to detect insertions and removals.

		var xNext = xKids[xIndex + 1];
		var yNext = yKids[yIndex + 1];

		if (xNext)
		{
			var xNextKey = xNext.a;
			var xNextNode = xNext.b;
			oldMatch = yKey === xNextKey;
		}

		if (yNext)
		{
			var yNextKey = yNext.a;
			var yNextNode = yNext.b;
			newMatch = xKey === yNextKey;
		}


		// swap x and y
		if (newMatch && oldMatch)
		{
			index++;
			_VirtualDom_diffHelp(xNode, yNextNode, localPatches, index);
			_VirtualDom_insertNode(changes, localPatches, xKey, yNode, yIndex, inserts);
			index += xNode.b || 0;

			index++;
			_VirtualDom_removeNode(changes, localPatches, xKey, xNextNode, index);
			index += xNextNode.b || 0;

			xIndex += 2;
			yIndex += 2;
			continue;
		}

		// insert y
		if (newMatch)
		{
			index++;
			_VirtualDom_insertNode(changes, localPatches, yKey, yNode, yIndex, inserts);
			_VirtualDom_diffHelp(xNode, yNextNode, localPatches, index);
			index += xNode.b || 0;

			xIndex += 1;
			yIndex += 2;
			continue;
		}

		// remove x
		if (oldMatch)
		{
			index++;
			_VirtualDom_removeNode(changes, localPatches, xKey, xNode, index);
			index += xNode.b || 0;

			index++;
			_VirtualDom_diffHelp(xNextNode, yNode, localPatches, index);
			index += xNextNode.b || 0;

			xIndex += 2;
			yIndex += 1;
			continue;
		}

		// remove x, insert y
		if (xNext && xNextKey === yNextKey)
		{
			index++;
			_VirtualDom_removeNode(changes, localPatches, xKey, xNode, index);
			_VirtualDom_insertNode(changes, localPatches, yKey, yNode, yIndex, inserts);
			index += xNode.b || 0;

			index++;
			_VirtualDom_diffHelp(xNextNode, yNextNode, localPatches, index);
			index += xNextNode.b || 0;

			xIndex += 2;
			yIndex += 2;
			continue;
		}

		break;
	}

	// eat up any remaining nodes with removeNode and insertNode

	while (xIndex < xLen)
	{
		index++;
		var x = xKids[xIndex];
		var xNode = x.b;
		_VirtualDom_removeNode(changes, localPatches, x.a, xNode, index);
		index += xNode.b || 0;
		xIndex++;
	}

	while (yIndex < yLen)
	{
		var endInserts = endInserts || [];
		var y = yKids[yIndex];
		_VirtualDom_insertNode(changes, localPatches, y.a, y.b, undefined, endInserts);
		yIndex++;
	}

	if (localPatches.length > 0 || inserts.length > 0 || endInserts)
	{
		_VirtualDom_pushPatch(patches, 8, rootIndex, {
			w: localPatches,
			x: inserts,
			y: endInserts
		});
	}
}



// CHANGES FROM KEYED DIFF


var _VirtualDom_POSTFIX = '_elmW6BL';


function _VirtualDom_insertNode(changes, localPatches, key, vnode, yIndex, inserts)
{
	var entry = changes[key];

	// never seen this key before
	if (!entry)
	{
		entry = {
			c: 0,
			z: vnode,
			r: yIndex,
			s: undefined
		};

		inserts.push({ r: yIndex, A: entry });
		changes[key] = entry;

		return;
	}

	// this key was removed earlier, a match!
	if (entry.c === 1)
	{
		inserts.push({ r: yIndex, A: entry });

		entry.c = 2;
		var subPatches = [];
		_VirtualDom_diffHelp(entry.z, vnode, subPatches, entry.r);
		entry.r = yIndex;
		entry.s.s = {
			w: subPatches,
			A: entry
		};

		return;
	}

	// this key has already been inserted or moved, a duplicate!
	_VirtualDom_insertNode(changes, localPatches, key + _VirtualDom_POSTFIX, vnode, yIndex, inserts);
}


function _VirtualDom_removeNode(changes, localPatches, key, vnode, index)
{
	var entry = changes[key];

	// never seen this key before
	if (!entry)
	{
		var patch = _VirtualDom_pushPatch(localPatches, 9, index, undefined);

		changes[key] = {
			c: 1,
			z: vnode,
			r: index,
			s: patch
		};

		return;
	}

	// this key was inserted earlier, a match!
	if (entry.c === 0)
	{
		entry.c = 2;
		var subPatches = [];
		_VirtualDom_diffHelp(vnode, entry.z, subPatches, index);

		_VirtualDom_pushPatch(localPatches, 9, index, {
			w: subPatches,
			A: entry
		});

		return;
	}

	// this key has already been removed or moved, a duplicate!
	_VirtualDom_removeNode(changes, localPatches, key + _VirtualDom_POSTFIX, vnode, index);
}



// ADD DOM NODES
//
// Each DOM node has an "index" assigned in order of traversal. It is important
// to minimize our crawl over the actual DOM, so these indexes (along with the
// descendantsCount of virtual nodes) let us skip touching entire subtrees of
// the DOM if we know there are no patches there.


function _VirtualDom_addDomNodes(domNode, vNode, patches, eventNode)
{
	_VirtualDom_addDomNodesHelp(domNode, vNode, patches, 0, 0, vNode.b, eventNode);
}


// assumes `patches` is non-empty and indexes increase monotonically.
function _VirtualDom_addDomNodesHelp(domNode, vNode, patches, i, low, high, eventNode)
{
	var patch = patches[i];
	var index = patch.r;

	while (index === low)
	{
		var patchType = patch.$;

		if (patchType === 1)
		{
			_VirtualDom_addDomNodes(domNode, vNode.k, patch.s, eventNode);
		}
		else if (patchType === 8)
		{
			patch.t = domNode;
			patch.u = eventNode;

			var subPatches = patch.s.w;
			if (subPatches.length > 0)
			{
				_VirtualDom_addDomNodesHelp(domNode, vNode, subPatches, 0, low, high, eventNode);
			}
		}
		else if (patchType === 9)
		{
			patch.t = domNode;
			patch.u = eventNode;

			var data = patch.s;
			if (data)
			{
				data.A.s = domNode;
				var subPatches = data.w;
				if (subPatches.length > 0)
				{
					_VirtualDom_addDomNodesHelp(domNode, vNode, subPatches, 0, low, high, eventNode);
				}
			}
		}
		else
		{
			patch.t = domNode;
			patch.u = eventNode;
		}

		i++;

		if (!(patch = patches[i]) || (index = patch.r) > high)
		{
			return i;
		}
	}

	var tag = vNode.$;

	if (tag === 4)
	{
		var subNode = vNode.k;

		while (subNode.$ === 4)
		{
			subNode = subNode.k;
		}

		return _VirtualDom_addDomNodesHelp(domNode, subNode, patches, i, low + 1, high, domNode.elm_event_node_ref);
	}

	// tag must be 1 or 2 at this point

	var vKids = vNode.e;
	var childNodes = domNode.childNodes;
	for (var j = 0; j < vKids.length; j++)
	{
		low++;
		var vKid = tag === 1 ? vKids[j] : vKids[j].b;
		var nextLow = low + (vKid.b || 0);
		if (low <= index && index <= nextLow)
		{
			i = _VirtualDom_addDomNodesHelp(childNodes[j], vKid, patches, i, low, nextLow, eventNode);
			if (!(patch = patches[i]) || (index = patch.r) > high)
			{
				return i;
			}
		}
		low = nextLow;
	}
	return i;
}



// APPLY PATCHES


function _VirtualDom_applyPatches(rootDomNode, oldVirtualNode, patches, eventNode)
{
	if (patches.length === 0)
	{
		return rootDomNode;
	}

	_VirtualDom_addDomNodes(rootDomNode, oldVirtualNode, patches, eventNode);
	return _VirtualDom_applyPatchesHelp(rootDomNode, patches);
}

function _VirtualDom_applyPatchesHelp(rootDomNode, patches)
{
	for (var i = 0; i < patches.length; i++)
	{
		var patch = patches[i];
		var localDomNode = patch.t
		var newNode = _VirtualDom_applyPatch(localDomNode, patch);
		if (localDomNode === rootDomNode)
		{
			rootDomNode = newNode;
		}
	}
	return rootDomNode;
}

function _VirtualDom_applyPatch(domNode, patch)
{
	switch (patch.$)
	{
		case 0:
			return _VirtualDom_applyPatchRedraw(domNode, patch.s, patch.u);

		case 4:
			_VirtualDom_applyFacts(domNode, patch.u, patch.s);
			return domNode;

		case 3:
			domNode.replaceData(0, domNode.length, patch.s);
			return domNode;

		case 1:
			return _VirtualDom_applyPatchesHelp(domNode, patch.s);

		case 2:
			if (domNode.elm_event_node_ref)
			{
				domNode.elm_event_node_ref.j = patch.s;
			}
			else
			{
				domNode.elm_event_node_ref = { j: patch.s, p: patch.u };
			}
			return domNode;

		case 6:
			var data = patch.s;
			for (var i = 0; i < data.i; i++)
			{
				domNode.removeChild(domNode.childNodes[data.v]);
			}
			return domNode;

		case 7:
			var data = patch.s;
			var kids = data.e;
			var i = data.v;
			var theEnd = domNode.childNodes[i];
			for (; i < kids.length; i++)
			{
				domNode.insertBefore(_VirtualDom_render(kids[i], patch.u), theEnd);
			}
			return domNode;

		case 9:
			var data = patch.s;
			if (!data)
			{
				domNode.parentNode.removeChild(domNode);
				return domNode;
			}
			var entry = data.A;
			if (typeof entry.r !== 'undefined')
			{
				domNode.parentNode.removeChild(domNode);
			}
			entry.s = _VirtualDom_applyPatchesHelp(domNode, data.w);
			return domNode;

		case 8:
			return _VirtualDom_applyPatchReorder(domNode, patch);

		case 5:
			return patch.s(domNode);

		default:
			_Debug_crash(10); // 'Ran into an unknown patch!'
	}
}


function _VirtualDom_applyPatchRedraw(domNode, vNode, eventNode)
{
	var parentNode = domNode.parentNode;
	var newNode = _VirtualDom_render(vNode, eventNode);

	if (!newNode.elm_event_node_ref)
	{
		newNode.elm_event_node_ref = domNode.elm_event_node_ref;
	}

	if (parentNode && newNode !== domNode)
	{
		parentNode.replaceChild(newNode, domNode);
	}
	return newNode;
}


function _VirtualDom_applyPatchReorder(domNode, patch)
{
	var data = patch.s;

	// remove end inserts
	var frag = _VirtualDom_applyPatchReorderEndInsertsHelp(data.y, patch);

	// removals
	domNode = _VirtualDom_applyPatchesHelp(domNode, data.w);

	// inserts
	var inserts = data.x;
	for (var i = 0; i < inserts.length; i++)
	{
		var insert = inserts[i];
		var entry = insert.A;
		var node = entry.c === 2
			? entry.s
			: _VirtualDom_render(entry.z, patch.u);
		domNode.insertBefore(node, domNode.childNodes[insert.r]);
	}

	// add end inserts
	if (frag)
	{
		_VirtualDom_appendChild(domNode, frag);
	}

	return domNode;
}


function _VirtualDom_applyPatchReorderEndInsertsHelp(endInserts, patch)
{
	if (!endInserts)
	{
		return;
	}

	var frag = _VirtualDom_doc.createDocumentFragment();
	for (var i = 0; i < endInserts.length; i++)
	{
		var insert = endInserts[i];
		var entry = insert.A;
		_VirtualDom_appendChild(frag, entry.c === 2
			? entry.s
			: _VirtualDom_render(entry.z, patch.u)
		);
	}
	return frag;
}


function _VirtualDom_virtualize(node)
{
	// TEXT NODES

	if (node.nodeType === 3)
	{
		return _VirtualDom_text(node.textContent);
	}


	// WEIRD NODES

	if (node.nodeType !== 1)
	{
		return _VirtualDom_text('');
	}


	// ELEMENT NODES

	var attrList = _List_Nil;
	var attrs = node.attributes;
	for (var i = attrs.length; i--; )
	{
		var attr = attrs[i];
		var name = attr.name;
		var value = attr.value;
		attrList = _List_Cons( A2(_VirtualDom_attribute, name, value), attrList );
	}

	var tag = node.tagName.toLowerCase();
	var kidList = _List_Nil;
	var kids = node.childNodes;

	for (var i = kids.length; i--; )
	{
		kidList = _List_Cons(_VirtualDom_virtualize(kids[i]), kidList);
	}
	return A3(_VirtualDom_node, tag, attrList, kidList);
}

function _VirtualDom_dekey(keyedNode)
{
	var keyedKids = keyedNode.e;
	var len = keyedKids.length;
	var kids = new Array(len);
	for (var i = 0; i < len; i++)
	{
		kids[i] = keyedKids[i].b;
	}

	return {
		$: 1,
		c: keyedNode.c,
		d: keyedNode.d,
		e: kids,
		f: keyedNode.f,
		b: keyedNode.b
	};
}




// ELEMENT


var _Debugger_element;

var _Browser_element = _Debugger_element || F4(function(impl, flagDecoder, debugMetadata, args)
{
	return _Platform_initialize(
		flagDecoder,
		args,
		impl.j8,
		impl.kC,
		impl.lf,
		function(sendToApp, initialModel) {
			var view = impl.kb;
			/**/
			var domNode = args['node'];
			//*/
			/**_UNUSED/
			var domNode = args && args['node'] ? args['node'] : _Debug_crash(0);
			//*/
			var currNode = _VirtualDom_virtualize(domNode);

			return _Browser_makeAnimator(initialModel, function(model)
			{
				var nextNode = view(model);
				var patches = _VirtualDom_diff(currNode, nextNode);
				domNode = _VirtualDom_applyPatches(domNode, currNode, patches, sendToApp);
				currNode = nextNode;
			});
		}
	);
});



// DOCUMENT


var _Debugger_document;

var _Browser_document = _Debugger_document || F4(function(impl, flagDecoder, debugMetadata, args)
{
	return _Platform_initialize(
		flagDecoder,
		args,
		impl.j8,
		impl.kC,
		impl.lf,
		function(sendToApp, initialModel) {
			var divertHrefToApp = impl.d7 && impl.d7(sendToApp)
			var view = impl.kb;
			var title = _VirtualDom_doc.title;
			var bodyNode = _VirtualDom_doc.body;
			var currNode = _VirtualDom_virtualize(bodyNode);
			return _Browser_makeAnimator(initialModel, function(model)
			{
				_VirtualDom_divertHrefToApp = divertHrefToApp;
				var doc = view(model);
				var nextNode = _VirtualDom_node('body')(_List_Nil)(doc.dI);
				var patches = _VirtualDom_diff(currNode, nextNode);
				bodyNode = _VirtualDom_applyPatches(bodyNode, currNode, patches, sendToApp);
				currNode = nextNode;
				_VirtualDom_divertHrefToApp = 0;
				(title !== doc.eb) && (_VirtualDom_doc.title = title = doc.eb);
			});
		}
	);
});



// ANIMATION


var _Browser_cancelAnimationFrame =
	typeof cancelAnimationFrame !== 'undefined'
		? cancelAnimationFrame
		: function(id) { clearTimeout(id); };

var _Browser_requestAnimationFrame =
	typeof requestAnimationFrame !== 'undefined'
		? requestAnimationFrame
		: function(callback) { return setTimeout(callback, 1000 / 60); };


function _Browser_makeAnimator(model, draw)
{
	draw(model);

	var state = 0;

	function updateIfNeeded()
	{
		state = state === 1
			? 0
			: ( _Browser_requestAnimationFrame(updateIfNeeded), draw(model), 1 );
	}

	return function(nextModel, isSync)
	{
		model = nextModel;

		isSync
			? ( draw(model),
				state === 2 && (state = 1)
				)
			: ( state === 0 && _Browser_requestAnimationFrame(updateIfNeeded),
				state = 2
				);
	};
}



// APPLICATION


function _Browser_application(impl)
{
	var onUrlChange = impl.k6;
	var onUrlRequest = impl.la;
	var key = function() { key.a(onUrlChange(_Browser_getUrl())); };

	return _Browser_document({
		d7: function(sendToApp)
		{
			key.a = sendToApp;
			_Browser_window.addEventListener('popstate', key);
			_Browser_window.navigator.userAgent.indexOf('Trident') < 0 || _Browser_window.addEventListener('hashchange', key);

			return F2(function(domNode, event)
			{
				if (!event.ctrlKey && !event.metaKey && !event.shiftKey && event.button < 1 && !domNode.target && !domNode.hasAttribute('download'))
				{
					event.preventDefault();
					var href = domNode.href;
					var curr = _Browser_getUrl();
					var next = $elm$url$Url$fromString(href).a;
					sendToApp(onUrlRequest(
						(next
							&& curr.iq === next.iq
							&& curr.gV === next.gV
							&& curr.hk.a === next.hk.a
						)
							? $elm$browser$Browser$Internal(next)
							: $elm$browser$Browser$External(href)
					));
				}
			});
		},
		j8: function(flags)
		{
			return A3(impl.j8, flags, _Browser_getUrl(), key);
		},
		kb: impl.kb,
		kC: impl.kC,
		lf: impl.lf
	});
}

function _Browser_getUrl()
{
	return $elm$url$Url$fromString(_VirtualDom_doc.location.href).a || _Debug_crash(1);
}

var _Browser_go = F2(function(key, n)
{
	return A2($elm$core$Task$perform, $elm$core$Basics$never, _Scheduler_binding(function() {
		n && history.go(n);
		key();
	}));
});

var _Browser_pushUrl = F2(function(key, url)
{
	return A2($elm$core$Task$perform, $elm$core$Basics$never, _Scheduler_binding(function() {
		history.pushState({}, '', url);
		key();
	}));
});

var _Browser_replaceUrl = F2(function(key, url)
{
	return A2($elm$core$Task$perform, $elm$core$Basics$never, _Scheduler_binding(function() {
		history.replaceState({}, '', url);
		key();
	}));
});



// GLOBAL EVENTS


var _Browser_fakeNode = { addEventListener: function() {}, removeEventListener: function() {} };
var _Browser_doc = typeof document !== 'undefined' ? document : _Browser_fakeNode;
var _Browser_window = typeof window !== 'undefined' ? window : _Browser_fakeNode;

var _Browser_on = F3(function(node, eventName, sendToSelf)
{
	return _Scheduler_spawn(_Scheduler_binding(function(callback)
	{
		function handler(event)	{ _Scheduler_rawSpawn(sendToSelf(event)); }
		node.addEventListener(eventName, handler, _VirtualDom_passiveSupported && { passive: true });
		return function() { node.removeEventListener(eventName, handler); };
	}));
});

var _Browser_decodeEvent = F2(function(decoder, event)
{
	var result = _Json_runHelp(decoder, event);
	return $elm$core$Result$isOk(result) ? $elm$core$Maybe$Just(result.a) : $elm$core$Maybe$Nothing;
});



// PAGE VISIBILITY


function _Browser_visibilityInfo()
{
	return (typeof _VirtualDom_doc.hidden !== 'undefined')
		? { kt: 'hidden', cA: 'visibilitychange' }
		:
	(typeof _VirtualDom_doc.mozHidden !== 'undefined')
		? { kt: 'mozHidden', cA: 'mozvisibilitychange' }
		:
	(typeof _VirtualDom_doc.msHidden !== 'undefined')
		? { kt: 'msHidden', cA: 'msvisibilitychange' }
		:
	(typeof _VirtualDom_doc.webkitHidden !== 'undefined')
		? { kt: 'webkitHidden', cA: 'webkitvisibilitychange' }
		: { kt: 'hidden', cA: 'visibilitychange' };
}



// ANIMATION FRAMES


function _Browser_rAF()
{
	return _Scheduler_binding(function(callback)
	{
		var id = _Browser_requestAnimationFrame(function() {
			callback(_Scheduler_succeed(Date.now()));
		});

		return function() {
			_Browser_cancelAnimationFrame(id);
		};
	});
}


function _Browser_now()
{
	return _Scheduler_binding(function(callback)
	{
		callback(_Scheduler_succeed(Date.now()));
	});
}



// DOM STUFF


function _Browser_withNode(id, doStuff)
{
	return _Scheduler_binding(function(callback)
	{
		_Browser_requestAnimationFrame(function() {
			var node = document.getElementById(id);
			callback(node
				? _Scheduler_succeed(doStuff(node))
				: _Scheduler_fail($elm$browser$Browser$Dom$NotFound(id))
			);
		});
	});
}


function _Browser_withWindow(doStuff)
{
	return _Scheduler_binding(function(callback)
	{
		_Browser_requestAnimationFrame(function() {
			callback(_Scheduler_succeed(doStuff()));
		});
	});
}


// FOCUS and BLUR


var _Browser_call = F2(function(functionName, id)
{
	return _Browser_withNode(id, function(node) {
		node[functionName]();
		return _Utils_Tuple0;
	});
});



// WINDOW VIEWPORT


function _Browser_getViewport()
{
	return {
		kk: _Browser_getScene(),
		aU: {
			l: _Browser_window.pageXOffset,
			m: _Browser_window.pageYOffset,
			bt: _Browser_doc.documentElement.clientWidth,
			ks: _Browser_doc.documentElement.clientHeight
		}
	};
}

function _Browser_getScene()
{
	var body = _Browser_doc.body;
	var elem = _Browser_doc.documentElement;
	return {
		bt: Math.max(body.scrollWidth, body.offsetWidth, elem.scrollWidth, elem.offsetWidth, elem.clientWidth),
		ks: Math.max(body.scrollHeight, body.offsetHeight, elem.scrollHeight, elem.offsetHeight, elem.clientHeight)
	};
}

var _Browser_setViewport = F2(function(x, y)
{
	return _Browser_withWindow(function()
	{
		_Browser_window.scroll(x, y);
		return _Utils_Tuple0;
	});
});



// ELEMENT VIEWPORT


function _Browser_getViewportOf(id)
{
	return _Browser_withNode(id, function(node)
	{
		return {
			kk: {
				bt: node.scrollWidth,
				ks: node.scrollHeight
			},
			aU: {
				l: node.scrollLeft,
				m: node.scrollTop,
				bt: node.clientWidth,
				ks: node.clientHeight
			}
		};
	});
}


var _Browser_setViewportOf = F3(function(id, x, y)
{
	return _Browser_withNode(id, function(node)
	{
		node.scrollLeft = x;
		node.scrollTop = y;
		return _Utils_Tuple0;
	});
});



// ELEMENT


function _Browser_getElement(id)
{
	return _Browser_withNode(id, function(node)
	{
		var rect = node.getBoundingClientRect();
		var x = _Browser_window.pageXOffset;
		var y = _Browser_window.pageYOffset;
		return {
			kk: _Browser_getScene(),
			aU: {
				l: x,
				m: y,
				bt: _Browser_doc.documentElement.clientWidth,
				ks: _Browser_doc.documentElement.clientHeight
			},
			kG: {
				l: x + rect.left,
				m: y + rect.top,
				bt: rect.width,
				ks: rect.height
			}
		};
	});
}



// LOAD and RELOAD


function _Browser_reload(skipCache)
{
	return A2($elm$core$Task$perform, $elm$core$Basics$never, _Scheduler_binding(function(callback)
	{
		_VirtualDom_doc.location.reload(skipCache);
	}));
}

function _Browser_load(url)
{
	return A2($elm$core$Task$perform, $elm$core$Basics$never, _Scheduler_binding(function(callback)
	{
		try
		{
			_Browser_window.location = url;
		}
		catch(err)
		{
			// Only Firefox can throw a NS_ERROR_MALFORMED_URI exception here.
			// Other browsers reload the page, so let's be consistent about that.
			_VirtualDom_doc.location.reload(false);
		}
	}));
}



var _Bitwise_and = F2(function(a, b)
{
	return a & b;
});

var _Bitwise_or = F2(function(a, b)
{
	return a | b;
});

var _Bitwise_xor = F2(function(a, b)
{
	return a ^ b;
});

function _Bitwise_complement(a)
{
	return ~a;
};

var _Bitwise_shiftLeftBy = F2(function(offset, a)
{
	return a << offset;
});

var _Bitwise_shiftRightBy = F2(function(offset, a)
{
	return a >> offset;
});

var _Bitwise_shiftRightZfBy = F2(function(offset, a)
{
	return a >>> offset;
});
var $elm$core$List$cons = _List_cons;
var $elm$core$Dict$foldr = F3(
	function (func, acc, t) {
		foldr:
		while (true) {
			if (t.$ === -2) {
				return acc;
			} else {
				var key = t.b;
				var value = t.c;
				var left = t.d;
				var right = t.e;
				var $temp$func = func,
					$temp$acc = A3(
					func,
					key,
					value,
					A3($elm$core$Dict$foldr, func, acc, right)),
					$temp$t = left;
				func = $temp$func;
				acc = $temp$acc;
				t = $temp$t;
				continue foldr;
			}
		}
	});
var $elm$core$Dict$keys = function (dict) {
	return A3(
		$elm$core$Dict$foldr,
		F3(
			function (key, value, keyList) {
				return A2($elm$core$List$cons, key, keyList);
			}),
		_List_Nil,
		dict);
};
var $elm$core$Set$toList = function (_v0) {
	var dict = _v0;
	return $elm$core$Dict$keys(dict);
};
var $elm$core$Dict$toList = function (dict) {
	return A3(
		$elm$core$Dict$foldr,
		F3(
			function (key, value, list) {
				return A2(
					$elm$core$List$cons,
					_Utils_Tuple2(key, value),
					list);
			}),
		_List_Nil,
		dict);
};
var $elm$core$Elm$JsArray$foldr = _JsArray_foldr;
var $elm$core$Array$foldr = F3(
	function (func, baseCase, _v0) {
		var tree = _v0.c;
		var tail = _v0.d;
		var helper = F2(
			function (node, acc) {
				if (!node.$) {
					var subTree = node.a;
					return A3($elm$core$Elm$JsArray$foldr, helper, acc, subTree);
				} else {
					var values = node.a;
					return A3($elm$core$Elm$JsArray$foldr, func, acc, values);
				}
			});
		return A3(
			$elm$core$Elm$JsArray$foldr,
			helper,
			A3($elm$core$Elm$JsArray$foldr, func, baseCase, tail),
			tree);
	});
var $elm$core$Array$toList = function (array) {
	return A3($elm$core$Array$foldr, $elm$core$List$cons, _List_Nil, array);
};
var $elm$core$Basics$EQ = 1;
var $elm$core$Basics$GT = 2;
var $elm$core$Basics$LT = 0;
var $author$project$MobileBoatActions$Read = function (a) {
	return {$: 0, a: a};
};
var $elm$core$Result$Ok = function (a) {
	return {$: 0, a: a};
};
var $elm$core$Result$Err = function (a) {
	return {$: 1, a: a};
};
var $elm$core$Result$isOk = function (result) {
	if (!result.$) {
		return true;
	} else {
		return false;
	}
};
var $elm$json$Json$Decode$Field = F2(
	function (a, b) {
		return {$: 0, a: a, b: b};
	});
var $elm$json$Json$Decode$Index = F2(
	function (a, b) {
		return {$: 1, a: a, b: b};
	});
var $elm$json$Json$Decode$OneOf = function (a) {
	return {$: 2, a: a};
};
var $elm$json$Json$Decode$Failure = F2(
	function (a, b) {
		return {$: 3, a: a, b: b};
	});
var $elm$core$List$foldl = F3(
	function (func, acc, list) {
		foldl:
		while (true) {
			if (!list.b) {
				return acc;
			} else {
				var x = list.a;
				var xs = list.b;
				var $temp$func = func,
					$temp$acc = A2(func, x, acc),
					$temp$list = xs;
				func = $temp$func;
				acc = $temp$acc;
				list = $temp$list;
				continue foldl;
			}
		}
	});
var $elm$core$List$reverse = function (list) {
	return A3($elm$core$List$foldl, $elm$core$List$cons, _List_Nil, list);
};
var $elm$core$Basics$le = _Utils_le;
var $elm$core$Basics$sub = _Basics_sub;
var $elm$core$Elm$JsArray$empty = _JsArray_empty;
var $elm$core$Basics$ceiling = _Basics_ceiling;
var $elm$core$Basics$fdiv = _Basics_fdiv;
var $elm$core$Basics$logBase = F2(
	function (base, number) {
		return _Basics_log(number) / _Basics_log(base);
	});
var $elm$core$Basics$toFloat = _Basics_toFloat;
var $elm$core$Array$branchFactor = 32;
var $elm$core$Array$shiftStep = $elm$core$Basics$ceiling(
	A2($elm$core$Basics$logBase, 2, $elm$core$Array$branchFactor));
var $elm$core$Array$Array_elm_builtin = F4(
	function (a, b, c, d) {
		return {a: a, b: b, c: c, d: d};
	});
var $elm$core$Array$empty = A4($elm$core$Array$Array_elm_builtin, 0, $elm$core$Array$shiftStep, $elm$core$Elm$JsArray$empty, $elm$core$Elm$JsArray$empty);
var $elm$core$Elm$JsArray$initialize = _JsArray_initialize;
var $elm$core$Basics$remainderBy = _Basics_remainderBy;
var $elm$core$Basics$lt = _Utils_lt;
var $elm$core$Basics$apL = F2(
	function (f, x) {
		return f(x);
	});
var $elm$core$Array$Leaf = function (a) {
	return {$: 1, a: a};
};
var $elm$core$Basics$idiv = _Basics_idiv;
var $elm$core$Basics$eq = _Utils_equal;
var $elm$core$Basics$add = _Basics_add;
var $elm$core$Basics$apR = F2(
	function (x, f) {
		return f(x);
	});
var $elm$core$Basics$gt = _Utils_gt;
var $elm$core$Basics$max = F2(
	function (x, y) {
		return (_Utils_cmp(x, y) > 0) ? x : y;
	});
var $elm$core$Basics$mul = _Basics_mul;
var $elm$core$Basics$floor = _Basics_floor;
var $elm$core$Elm$JsArray$length = _JsArray_length;
var $elm$core$Tuple$first = function (_v0) {
	var x = _v0.a;
	return x;
};
var $elm$core$Array$SubTree = function (a) {
	return {$: 0, a: a};
};
var $elm$core$Elm$JsArray$initializeFromList = _JsArray_initializeFromList;
var $elm$core$Array$compressNodes = F2(
	function (nodes, acc) {
		compressNodes:
		while (true) {
			var _v0 = A2($elm$core$Elm$JsArray$initializeFromList, $elm$core$Array$branchFactor, nodes);
			var node = _v0.a;
			var remainingNodes = _v0.b;
			var newAcc = A2(
				$elm$core$List$cons,
				$elm$core$Array$SubTree(node),
				acc);
			if (!remainingNodes.b) {
				return $elm$core$List$reverse(newAcc);
			} else {
				var $temp$nodes = remainingNodes,
					$temp$acc = newAcc;
				nodes = $temp$nodes;
				acc = $temp$acc;
				continue compressNodes;
			}
		}
	});
var $elm$core$Array$treeFromBuilder = F2(
	function (nodeList, nodeListSize) {
		treeFromBuilder:
		while (true) {
			var newNodeSize = $elm$core$Basics$ceiling(nodeListSize / $elm$core$Array$branchFactor);
			if (newNodeSize === 1) {
				return A2($elm$core$Elm$JsArray$initializeFromList, $elm$core$Array$branchFactor, nodeList).a;
			} else {
				var $temp$nodeList = A2($elm$core$Array$compressNodes, nodeList, _List_Nil),
					$temp$nodeListSize = newNodeSize;
				nodeList = $temp$nodeList;
				nodeListSize = $temp$nodeListSize;
				continue treeFromBuilder;
			}
		}
	});
var $elm$core$Array$builderToArray = F2(
	function (reverseNodeList, builder) {
		if (!builder.a) {
			return A4(
				$elm$core$Array$Array_elm_builtin,
				$elm$core$Elm$JsArray$length(builder.b),
				$elm$core$Array$shiftStep,
				$elm$core$Elm$JsArray$empty,
				builder.b);
		} else {
			var correctNodeList = reverseNodeList ? $elm$core$List$reverse(builder.c) : builder.c;
			var treeLen = builder.a * $elm$core$Array$branchFactor;
			var depth = $elm$core$Basics$floor(
				A2($elm$core$Basics$logBase, $elm$core$Array$branchFactor, treeLen - 1));
			var tree = A2($elm$core$Array$treeFromBuilder, correctNodeList, builder.a);
			return A4(
				$elm$core$Array$Array_elm_builtin,
				$elm$core$Elm$JsArray$length(builder.b) + treeLen,
				A2($elm$core$Basics$max, 5, depth * $elm$core$Array$shiftStep),
				tree,
				builder.b);
		}
	});
var $elm$core$Array$initializeHelp = F5(
	function (fn, fromIndex, len, nodeList, tail) {
		initializeHelp:
		while (true) {
			if (fromIndex < 0) {
				return A2(
					$elm$core$Array$builderToArray,
					false,
					{b: tail, c: nodeList, a: (len / $elm$core$Array$branchFactor) | 0});
			} else {
				var leaf = $elm$core$Array$Leaf(
					A3($elm$core$Elm$JsArray$initialize, $elm$core$Array$branchFactor, fromIndex, fn));
				var $temp$fn = fn,
					$temp$fromIndex = fromIndex - $elm$core$Array$branchFactor,
					$temp$len = len,
					$temp$nodeList = A2($elm$core$List$cons, leaf, nodeList),
					$temp$tail = tail;
				fn = $temp$fn;
				fromIndex = $temp$fromIndex;
				len = $temp$len;
				nodeList = $temp$nodeList;
				tail = $temp$tail;
				continue initializeHelp;
			}
		}
	});
var $elm$core$Array$initialize = F2(
	function (len, fn) {
		if (len <= 0) {
			return $elm$core$Array$empty;
		} else {
			var tailLen = len % $elm$core$Array$branchFactor;
			var initialFromIndex = (len - tailLen) - $elm$core$Array$branchFactor;
			var tail = A3($elm$core$Elm$JsArray$initialize, tailLen, len - tailLen, fn);
			return A5($elm$core$Array$initializeHelp, fn, initialFromIndex, len, _List_Nil, tail);
		}
	});
var $elm$core$Maybe$Just = function (a) {
	return {$: 0, a: a};
};
var $elm$core$Maybe$Nothing = {$: 1};
var $elm$core$String$all = _String_all;
var $elm$core$Basics$and = _Basics_and;
var $elm$core$String$join = F2(
	function (sep, chunks) {
		return A2(
			_String_join,
			sep,
			_List_toArray(chunks));
	});
var $elm$core$Basics$append = _Utils_append;
var $elm$json$Json$Encode$encode = _Json_encode;
var $elm$core$String$split = F2(
	function (sep, string) {
		return _List_fromArray(
			A2(_String_split, sep, string));
	});
var $elm$json$Json$Decode$indent = function (str) {
	return A2(
		$elm$core$String$join,
		'\u000A    ',
		A2($elm$core$String$split, '\u000A', str));
};
var $elm$core$List$length = function (xs) {
	return A3(
		$elm$core$List$foldl,
		F2(
			function (_v0, i) {
				return i + 1;
			}),
		0,
		xs);
};
var $elm$core$String$uncons = _String_uncons;
var $elm$core$String$fromInt = _String_fromNumber;
var $elm$core$Basics$or = _Basics_or;
var $elm$core$Char$toCode = _Char_toCode;
var $elm$core$Char$isLower = function (_char) {
	var code = $elm$core$Char$toCode(_char);
	return (97 <= code) && (code <= 122);
};
var $elm$core$Char$isUpper = function (_char) {
	var code = $elm$core$Char$toCode(_char);
	return (code <= 90) && (65 <= code);
};
var $elm$core$Char$isAlpha = function (_char) {
	return $elm$core$Char$isLower(_char) || $elm$core$Char$isUpper(_char);
};
var $elm$core$List$map2 = _List_map2;
var $elm$core$List$rangeHelp = F3(
	function (lo, hi, list) {
		rangeHelp:
		while (true) {
			if (_Utils_cmp(lo, hi) < 1) {
				var $temp$lo = lo,
					$temp$hi = hi - 1,
					$temp$list = A2($elm$core$List$cons, hi, list);
				lo = $temp$lo;
				hi = $temp$hi;
				list = $temp$list;
				continue rangeHelp;
			} else {
				return list;
			}
		}
	});
var $elm$core$List$range = F2(
	function (lo, hi) {
		return A3($elm$core$List$rangeHelp, lo, hi, _List_Nil);
	});
var $elm$core$List$indexedMap = F2(
	function (f, xs) {
		return A3(
			$elm$core$List$map2,
			f,
			A2(
				$elm$core$List$range,
				0,
				$elm$core$List$length(xs) - 1),
			xs);
	});
var $elm$core$Char$isDigit = function (_char) {
	var code = $elm$core$Char$toCode(_char);
	return (code <= 57) && (48 <= code);
};
var $elm$core$Char$isAlphaNum = function (_char) {
	return $elm$core$Char$isLower(_char) || ($elm$core$Char$isUpper(_char) || $elm$core$Char$isDigit(_char));
};
var $elm$json$Json$Decode$errorToString = function (error) {
	return A2($elm$json$Json$Decode$errorToStringHelp, error, _List_Nil);
};
var $elm$json$Json$Decode$errorOneOf = F2(
	function (i, error) {
		return '\u000A\u000A(' + ($elm$core$String$fromInt(i + 1) + (') ' + $elm$json$Json$Decode$indent(
			$elm$json$Json$Decode$errorToString(error))));
	});
var $elm$json$Json$Decode$errorToStringHelp = F2(
	function (error, context) {
		errorToStringHelp:
		while (true) {
			switch (error.$) {
				case 0:
					var f = error.a;
					var err = error.b;
					var isSimple = function () {
						var _v1 = $elm$core$String$uncons(f);
						if (_v1.$ === 1) {
							return false;
						} else {
							var _v2 = _v1.a;
							var _char = _v2.a;
							var rest = _v2.b;
							return $elm$core$Char$isAlpha(_char) && A2($elm$core$String$all, $elm$core$Char$isAlphaNum, rest);
						}
					}();
					var fieldName = isSimple ? ('.' + f) : ('[\u0027' + (f + '\u0027]'));
					var $temp$error = err,
						$temp$context = A2($elm$core$List$cons, fieldName, context);
					error = $temp$error;
					context = $temp$context;
					continue errorToStringHelp;
				case 1:
					var i = error.a;
					var err = error.b;
					var indexName = '[' + ($elm$core$String$fromInt(i) + ']');
					var $temp$error = err,
						$temp$context = A2($elm$core$List$cons, indexName, context);
					error = $temp$error;
					context = $temp$context;
					continue errorToStringHelp;
				case 2:
					var errors = error.a;
					if (!errors.b) {
						return 'Ran into a Json.Decode.oneOf with no possibilities' + function () {
							if (!context.b) {
								return '!';
							} else {
								return ' at json' + A2(
									$elm$core$String$join,
									'',
									$elm$core$List$reverse(context));
							}
						}();
					} else {
						if (!errors.b.b) {
							var err = errors.a;
							var $temp$error = err,
								$temp$context = context;
							error = $temp$error;
							context = $temp$context;
							continue errorToStringHelp;
						} else {
							var starter = function () {
								if (!context.b) {
									return 'Json.Decode.oneOf';
								} else {
									return 'The Json.Decode.oneOf at json' + A2(
										$elm$core$String$join,
										'',
										$elm$core$List$reverse(context));
								}
							}();
							var introduction = starter + (' failed in the following ' + ($elm$core$String$fromInt(
								$elm$core$List$length(errors)) + ' ways:'));
							return A2(
								$elm$core$String$join,
								'\u000A\u000A',
								A2(
									$elm$core$List$cons,
									introduction,
									A2($elm$core$List$indexedMap, $elm$json$Json$Decode$errorOneOf, errors)));
						}
					}
				default:
					var msg = error.a;
					var json = error.b;
					var introduction = function () {
						if (!context.b) {
							return 'Problem with the given value:\u000A\u000A';
						} else {
							return 'Problem with the value at json' + (A2(
								$elm$core$String$join,
								'',
								$elm$core$List$reverse(context)) + ':\u000A\u000A    ');
						}
					}();
					return introduction + ($elm$json$Json$Decode$indent(
						A2($elm$json$Json$Encode$encode, 4, json)) + ('\u000A\u000A' + msg));
			}
		}
	});
var $elm$core$Platform$Cmd$batch = _Platform_batch;
var $elm$core$Platform$Cmd$none = $elm$core$Platform$Cmd$batch(_List_Nil);
var $elm$json$Json$Decode$field = _Json_decodeField;
var $elm$core$List$foldrHelper = F4(
	function (fn, acc, ctr, ls) {
		if (!ls.b) {
			return acc;
		} else {
			var a = ls.a;
			var r1 = ls.b;
			if (!r1.b) {
				return A2(fn, a, acc);
			} else {
				var b = r1.a;
				var r2 = r1.b;
				if (!r2.b) {
					return A2(
						fn,
						a,
						A2(fn, b, acc));
				} else {
					var c = r2.a;
					var r3 = r2.b;
					if (!r3.b) {
						return A2(
							fn,
							a,
							A2(
								fn,
								b,
								A2(fn, c, acc)));
					} else {
						var d = r3.a;
						var r4 = r3.b;
						var res = (ctr > 500) ? A3(
							$elm$core$List$foldl,
							fn,
							acc,
							$elm$core$List$reverse(r4)) : A4($elm$core$List$foldrHelper, fn, acc, ctr + 1, r4);
						return A2(
							fn,
							a,
							A2(
								fn,
								b,
								A2(
									fn,
									c,
									A2(fn, d, res))));
					}
				}
			}
		}
	});
var $elm$core$List$foldr = F3(
	function (fn, acc, ls) {
		return A4($elm$core$List$foldrHelper, fn, acc, 0, ls);
	});
var $elm$json$Json$Decode$at = F2(
	function (fields, decoder) {
		return A3($elm$core$List$foldr, $elm$json$Json$Decode$field, decoder, fields);
	});
var $elm$json$Json$Decode$map = _Json_map1;
var $elm$json$Json$Decode$map2 = _Json_map2;
var $elm$json$Json$Decode$succeed = _Json_succeed;
var $elm$virtual_dom$VirtualDom$toHandlerInt = function (handler) {
	switch (handler.$) {
		case 0:
			return 0;
		case 1:
			return 1;
		case 2:
			return 2;
		default:
			return 3;
	}
};
var $elm$json$Json$Encode$string = _Json_wrap;
var $elm$html$Html$Attributes$stringProperty = F2(
	function (key, string) {
		return A2(
			_VirtualDom_property,
			key,
			$elm$json$Json$Encode$string(string));
	});
var $elm$html$Html$Attributes$id = $elm$html$Html$Attributes$stringProperty('id');
var $elm$virtual_dom$VirtualDom$on = _VirtualDom_on;
var $elm$virtual_dom$VirtualDom$Normal = function (a) {
	return {$: 0, a: a};
};
var $elm$html$Html$Events$on = F2(
	function (event, decoder) {
		return A2(
			$elm$virtual_dom$VirtualDom$on,
			event,
			$elm$virtual_dom$VirtualDom$Normal(decoder));
	});
var $elm$html$Html$div = _VirtualDom_node('div');
var $elm$core$List$map = F2(
	function (f, xs) {
		return A3(
			$elm$core$List$foldr,
			F2(
				function (x, acc) {
					return A2(
						$elm$core$List$cons,
						f(x),
						acc);
				}),
			_List_Nil,
			xs);
	});
var $elm$core$Basics$not = _Basics_not;
var $author$project$MobileBoatActions$Give = F2(
	function (a, b) {
		return {$: 1, a: a, b: b};
	});
var $elm$virtual_dom$VirtualDom$text = _VirtualDom_text;
var $elm$html$Html$text = $elm$virtual_dom$VirtualDom$text;
var $elm$html$Html$Attributes$class = $elm$html$Html$Attributes$stringProperty('className');
var $elm$html$Html$label = _VirtualDom_node('label');
var $elm$html$Html$Attributes$value = $elm$html$Html$Attributes$stringProperty('value');
var $elm$html$Html$button = _VirtualDom_node('button');
var $elm$json$Json$Encode$bool = _Json_wrap;
var $elm$html$Html$Attributes$boolProperty = F2(
	function (key, bool) {
		return A2(
			_VirtualDom_property,
			key,
			$elm$json$Json$Encode$bool(bool));
	});
var $elm$html$Html$Attributes$hidden = $elm$html$Html$Attributes$boolProperty('hidden');
var $elm$html$Html$option = _VirtualDom_node('option');
var $elm$html$Html$select = _VirtualDom_node('select');
var $elm$json$Json$Decode$string = _Json_decodeString;
var $elm$html$Html$Events$onClick = function (msg) {
	return A2(
		$elm$html$Html$Events$on,
		'click',
		$elm$json$Json$Decode$succeed(msg));
};
var $elm$core$String$toUpper = _String_toUpper;
var $author$project$MobileBoatActions$describe = function (r) {
	return {
		hw: r.cE === 'diesel',
		cE: $elm$core$String$toUpper(r.cE),
		bB: r.bB,
		cU: r.cU,
		fp: r.fp,
		a$: r.a$
	};
};
var $elm$html$Html$Attributes$disabled = $elm$html$Html$Attributes$boolProperty('disabled');
var $elm$html$Html$Attributes$selected = $elm$html$Html$Attributes$boolProperty('selected');
var $elm$core$List$filter = F2(
	function (isGood, list) {
		return A3(
			$elm$core$List$foldr,
			F2(
				function (x, xs) {
					return isGood(x) ? A2($elm$core$List$cons, x, xs) : xs;
				}),
			_List_Nil,
			list);
	});
var $elm$core$Tuple$second = function (_v0) {
	var y = _v0.b;
	return y;
};
var $elm$html$Html$Attributes$classList = function (classes) {
	return $elm$html$Html$Attributes$class(
		A2(
			$elm$core$String$join,
			' ',
			A2(
				$elm$core$List$map,
				$elm$core$Tuple$first,
				A2($elm$core$List$filter, $elm$core$Tuple$second, classes))));
};
var $author$project$MobileBoatActions$view = function (model) {
	var r = $author$project$MobileBoatActions$describe(model);
	return A2(
		$elm$html$Html$div,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$class('mobile-boat-actions')
			]),
		_List_fromArray(
			[
				A2(
				$elm$html$Html$button,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('mobile-engine'),
						$elm$html$Html$Attributes$disabled(!r.cU.cE),
						$elm$html$Html$Events$onClick(
						A2($author$project$MobileBoatActions$Give, 'engine', ''))
					]),
				_List_fromArray(
					[
						$elm$html$Html$text(r.cE)
					])),
				A2(
				$elm$html$Html$button,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('mobile-silent'),
						$elm$html$Html$Attributes$classList(
						_List_fromArray(
							[
								_Utils_Tuple2('active', r.bB)
							])),
						$elm$html$Html$Attributes$disabled(!r.cU.bB),
						$elm$html$Html$Events$onClick(
						A2($author$project$MobileBoatActions$Give, 'silent', ''))
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('SILENT')
					])),
				A2(
				$elm$html$Html$button,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('mobile-stop'),
						$elm$html$Html$Attributes$disabled(!r.cU.dQ),
						$elm$html$Html$Events$onClick(
						A2($author$project$MobileBoatActions$Give, 'stop', ''))
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('SUB STOP')
					])),
				A2(
				$elm$html$Html$button,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('mobile-decoy'),
						$elm$html$Html$Attributes$disabled(!r.cU.dY),
						$elm$html$Html$Events$onClick(
						A2($author$project$MobileBoatActions$Give, 'decoy', ''))
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('NOISEMAKER')
					])),
				A2(
				$elm$html$Html$button,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('mobile-repair'),
						$elm$html$Html$Attributes$disabled(!r.cU.aH),
						$elm$html$Html$Events$onClick(
						A2($author$project$MobileBoatActions$Give, 'repair', ''))
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('REPAIR')
					])),
				A2(
				$elm$html$Html$label,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('diesel-routing'),
						$elm$html$Html$Attributes$hidden(!r.hw)
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('Diesel power '),
						A2(
						$elm$html$Html$select,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('mobile-diesel-mode'),
								$elm$html$Html$Attributes$disabled(!r.cU.hw),
								A2(
								$elm$html$Html$Events$on,
								'change',
								A2(
									$elm$json$Json$Decode$map,
									$author$project$MobileBoatActions$Give('dieselMode'),
									A2(
										$elm$json$Json$Decode$at,
										_List_fromArray(
											['target', 'value']),
										$elm$json$Json$Decode$string)))
							]),
						A2(
							$elm$core$List$map,
							function (o) {
								return A2(
									$elm$html$Html$option,
									_List_fromArray(
										[
											$elm$html$Html$Attributes$value(o.aA),
											$elm$html$Html$Attributes$selected(
											_Utils_eq(o.aA, r.fp))
										]),
									_List_fromArray(
										[
											$elm$html$Html$text(o.hg)
										]));
							},
							r.a$))
					]))
			]));
};
var $elm$json$Json$Encode$object = function (pairs) {
	return _Json_wrap(
		A3(
			$elm$core$List$foldl,
			F2(
				function (_v0, obj) {
					var k = _v0.a;
					var v = _v0.b;
					return A3(_Json_addField, k, v, obj);
				}),
			_Json_emptyObject(0),
			pairs));
};
var $author$project$MobileBoatActions$subActionsOrder = _Platform_outgoingPort(
	'subActionsOrder',
	function ($) {
		return $elm$json$Json$Encode$object(
			_List_fromArray(
				[
					_Utils_Tuple2(
					'kind',
					$elm$json$Json$Encode$string($.dL)),
					_Utils_Tuple2(
					'value',
					$elm$json$Json$Encode$string($.aA))
				]));
	});
var $author$project$MobileBoatActions$update = F2(
	function (msg, model) {
		if (!msg.$) {
			var r = msg.a;
			return _Utils_Tuple2(r, $elm$core$Platform$Cmd$none);
		} else {
			var kind = msg.a;
			var v = msg.b;
			return _Utils_Tuple2(
				model,
				$author$project$MobileBoatActions$subActionsOrder(
					{dL: kind, aA: v}));
		}
	});
var $elm$core$Basics$never = function (_v0) {
	never:
	while (true) {
		var nvr = _v0;
		var $temp$_v0 = nvr;
		_v0 = $temp$_v0;
		continue never;
	}
};
var $elm$core$Task$andThen = _Scheduler_andThen;
var $elm$core$Task$succeed = _Scheduler_succeed;
var $elm$core$Task$map = F2(
	function (func, taskA) {
		return A2(
			$elm$core$Task$andThen,
			function (a) {
				return $elm$core$Task$succeed(
					func(a));
			},
			taskA);
	});
var $elm$core$Basics$identity = function (x) {
	return x;
};
var $elm$core$Task$Perform = $elm$core$Basics$identity;
var $elm$core$Task$init = $elm$core$Task$succeed(0);
var $elm$core$Task$map2 = F3(
	function (func, taskA, taskB) {
		return A2(
			$elm$core$Task$andThen,
			function (a) {
				return A2(
					$elm$core$Task$andThen,
					function (b) {
						return $elm$core$Task$succeed(
							A2(func, a, b));
					},
					taskB);
			},
			taskA);
	});
var $elm$core$Task$sequence = function (tasks) {
	return A3(
		$elm$core$List$foldr,
		$elm$core$Task$map2($elm$core$List$cons),
		$elm$core$Task$succeed(_List_Nil),
		tasks);
};
var $elm$core$Platform$sendToApp = _Platform_sendToApp;
var $elm$core$Task$spawnCmd = F2(
	function (router, _v0) {
		var task = _v0;
		return _Scheduler_spawn(
			A2(
				$elm$core$Task$andThen,
				$elm$core$Platform$sendToApp(router),
				task));
	});
var $elm$core$Task$onEffects = F3(
	function (router, commands, state) {
		return A2(
			$elm$core$Task$map,
			function (_v0) {
				return 0;
			},
			$elm$core$Task$sequence(
				A2(
					$elm$core$List$map,
					$elm$core$Task$spawnCmd(router),
					commands)));
	});
var $elm$core$Task$onSelfMsg = F3(
	function (_v0, _v1, _v2) {
		return $elm$core$Task$succeed(0);
	});
var $elm$core$Task$cmdMap = F2(
	function (tagger, _v0) {
		var task = _v0;
		return A2($elm$core$Task$map, tagger, task);
	});
_Platform_effectManagers['Task'] = _Platform_createManager($elm$core$Task$init, $elm$core$Task$onEffects, $elm$core$Task$onSelfMsg, $elm$core$Task$cmdMap);
var $elm$core$Task$command = _Platform_leaf('Task');
var $elm$core$Task$perform = F2(
	function (toMessage, task) {
		return $elm$core$Task$command(
			A2($elm$core$Task$map, toMessage, task));
	});
var $elm$browser$Browser$External = function (a) {
	return {$: 1, a: a};
};
var $elm$browser$Browser$Internal = function (a) {
	return {$: 0, a: a};
};
var $elm$browser$Browser$Dom$NotFound = $elm$core$Basics$identity;
var $elm$url$Url$Http = 0;
var $elm$url$Url$Https = 1;
var $elm$core$String$slice = _String_slice;
var $elm$core$String$length = _String_length;
var $elm$core$String$dropLeft = F2(
	function (n, string) {
		return (n < 1) ? string : A3(
			$elm$core$String$slice,
			n,
			$elm$core$String$length(string),
			string);
	});
var $elm$core$String$startsWith = _String_startsWith;
var $elm$core$String$left = F2(
	function (n, string) {
		return (n < 1) ? '' : A3($elm$core$String$slice, 0, n, string);
	});
var $elm$core$String$indexes = _String_indexes;
var $elm$core$String$isEmpty = function (string) {
	return string === '';
};
var $elm$url$Url$Url = F6(
	function (protocol, host, port_, path, query, fragment) {
		return {gV: host, g$: path, hk: port_, hl: query, ih: fragment, iq: protocol};
	});
var $elm$core$String$toInt = _String_toInt;
var $elm$core$String$contains = _String_contains;
var $elm$url$Url$chompBeforePath = F5(
	function (protocol, path, params, frag, str) {
		if ($elm$core$String$isEmpty(str) || A2($elm$core$String$contains, '@', str)) {
			return $elm$core$Maybe$Nothing;
		} else {
			var _v0 = A2($elm$core$String$indexes, ':', str);
			if (!_v0.b) {
				return $elm$core$Maybe$Just(
					A6($elm$url$Url$Url, protocol, str, $elm$core$Maybe$Nothing, path, params, frag));
			} else {
				if (!_v0.b.b) {
					var i = _v0.a;
					var _v1 = $elm$core$String$toInt(
						A2($elm$core$String$dropLeft, i + 1, str));
					if (_v1.$ === 1) {
						return $elm$core$Maybe$Nothing;
					} else {
						var port_ = _v1;
						return $elm$core$Maybe$Just(
							A6(
								$elm$url$Url$Url,
								protocol,
								A2($elm$core$String$left, i, str),
								port_,
								path,
								params,
								frag));
					}
				} else {
					return $elm$core$Maybe$Nothing;
				}
			}
		}
	});
var $elm$url$Url$chompBeforeQuery = F4(
	function (protocol, params, frag, str) {
		if ($elm$core$String$isEmpty(str)) {
			return $elm$core$Maybe$Nothing;
		} else {
			var _v0 = A2($elm$core$String$indexes, '/', str);
			if (!_v0.b) {
				return A5($elm$url$Url$chompBeforePath, protocol, '/', params, frag, str);
			} else {
				var i = _v0.a;
				return A5(
					$elm$url$Url$chompBeforePath,
					protocol,
					A2($elm$core$String$dropLeft, i, str),
					params,
					frag,
					A2($elm$core$String$left, i, str));
			}
		}
	});
var $elm$url$Url$chompBeforeFragment = F3(
	function (protocol, frag, str) {
		if ($elm$core$String$isEmpty(str)) {
			return $elm$core$Maybe$Nothing;
		} else {
			var _v0 = A2($elm$core$String$indexes, '?', str);
			if (!_v0.b) {
				return A4($elm$url$Url$chompBeforeQuery, protocol, $elm$core$Maybe$Nothing, frag, str);
			} else {
				var i = _v0.a;
				return A4(
					$elm$url$Url$chompBeforeQuery,
					protocol,
					$elm$core$Maybe$Just(
						A2($elm$core$String$dropLeft, i + 1, str)),
					frag,
					A2($elm$core$String$left, i, str));
			}
		}
	});
var $elm$url$Url$chompAfterProtocol = F2(
	function (protocol, str) {
		if ($elm$core$String$isEmpty(str)) {
			return $elm$core$Maybe$Nothing;
		} else {
			var _v0 = A2($elm$core$String$indexes, '#', str);
			if (!_v0.b) {
				return A3($elm$url$Url$chompBeforeFragment, protocol, $elm$core$Maybe$Nothing, str);
			} else {
				var i = _v0.a;
				return A3(
					$elm$url$Url$chompBeforeFragment,
					protocol,
					$elm$core$Maybe$Just(
						A2($elm$core$String$dropLeft, i + 1, str)),
					A2($elm$core$String$left, i, str));
			}
		}
	});
var $elm$url$Url$fromString = function (str) {
	return A2($elm$core$String$startsWith, 'http://', str) ? A2(
		$elm$url$Url$chompAfterProtocol,
		0,
		A2($elm$core$String$dropLeft, 7, str)) : (A2($elm$core$String$startsWith, 'https://', str) ? A2(
		$elm$url$Url$chompAfterProtocol,
		1,
		A2($elm$core$String$dropLeft, 8, str)) : $elm$core$Maybe$Nothing);
};
var $elm$browser$Browser$element = _Browser_element;
var $elm$json$Json$Decode$bool = _Json_decodeBool;
var $elm$json$Json$Decode$list = _Json_decodeList;
var $elm$json$Json$Decode$andThen = _Json_andThen;
var $author$project$MobileBoatActions$subActionsReading = _Platform_incomingPort(
	'subActionsReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (dieselModes) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (dieselMode) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (enabled) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (silent) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (engine) {
											return $elm$json$Json$Decode$succeed(
												{cE: engine, bB: silent, cU: enabled, fp: dieselMode, a$: dieselModes});
										},
										A2($elm$json$Json$Decode$field, 'engine', $elm$json$Json$Decode$string));
								},
								A2($elm$json$Json$Decode$field, 'silent', $elm$json$Json$Decode$bool));
						},
						A2(
							$elm$json$Json$Decode$field,
							'enabled',
							A2(
								$elm$json$Json$Decode$andThen,
								function (silent) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (repair) {
											return A2(
												$elm$json$Json$Decode$andThen,
												function (engine) {
													return A2(
														$elm$json$Json$Decode$andThen,
														function (diesel) {
															return A2(
																$elm$json$Json$Decode$andThen,
																function (decoy) {
																	return A2(
																		$elm$json$Json$Decode$andThen,
																		function (stop) {
																			return $elm$json$Json$Decode$succeed(
																				{dQ: stop, dY: decoy, hw: diesel, cE: engine, aH: repair, bB: silent});
																		},
																		A2($elm$json$Json$Decode$field, 'stop', $elm$json$Json$Decode$bool));
																},
																A2($elm$json$Json$Decode$field, 'decoy', $elm$json$Json$Decode$bool));
														},
														A2($elm$json$Json$Decode$field, 'diesel', $elm$json$Json$Decode$bool));
												},
												A2($elm$json$Json$Decode$field, 'engine', $elm$json$Json$Decode$bool));
										},
										A2($elm$json$Json$Decode$field, 'repair', $elm$json$Json$Decode$bool));
								},
								A2($elm$json$Json$Decode$field, 'silent', $elm$json$Json$Decode$bool))));
				},
				A2($elm$json$Json$Decode$field, 'dieselMode', $elm$json$Json$Decode$string));
		},
		A2(
			$elm$json$Json$Decode$field,
			'dieselModes',
			$elm$json$Json$Decode$list(
				A2(
					$elm$json$Json$Decode$andThen,
					function (value) {
						return A2(
							$elm$json$Json$Decode$andThen,
							function (label) {
								return $elm$json$Json$Decode$succeed(
									{hg: label, aA: value});
							},
							A2($elm$json$Json$Decode$field, 'label', $elm$json$Json$Decode$string));
					},
					A2($elm$json$Json$Decode$field, 'value', $elm$json$Json$Decode$string))))));
var $author$project$MobileBoatActions$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2(
				{
					cE: 'electric',
					bB: false,
					cU: {dQ: false, dY: false, hw: false, cE: false, aH: false, bB: false},
					fp: '',
					a$: _List_Nil
				},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$MobileBoatActions$view,
		kC: $author$project$MobileBoatActions$update,
		lf: function (_v1) {
			return $author$project$MobileBoatActions$subActionsReading($author$project$MobileBoatActions$Read);
		}
	});
var $elm$html$Html$strong = _VirtualDom_node('strong');
var $elm$virtual_dom$VirtualDom$attribute = F2(
	function (key, value) {
		return A2(
			_VirtualDom_attribute,
			_VirtualDom_noOnOrFormAction(key),
			_VirtualDom_noJavaScriptOrHtmlUri(value));
	});
var $elm$html$Html$Attributes$attribute = $elm$virtual_dom$VirtualDom$attribute;
var $author$project$PressureWarning$view = function (r) {
	return A2(
		$elm$html$Html$strong,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$id('pressure-warning'),
				A2($elm$html$Html$Attributes$attribute, 'role', 'status'),
				$elm$html$Html$Attributes$hidden(!r.ax),
				$elm$html$Html$Attributes$classList(
				_List_fromArray(
					[
						_Utils_Tuple2('critical', r.id)
					]))
			]),
		_List_fromArray(
			[
				$elm$html$Html$text(r.av)
			]));
};
var $elm$core$Basics$neq = _Utils_notEqual;
var $elm$core$Basics$isNaN = _Basics_isNaN;
var $elm$core$String$fromFloat = _String_fromNumber;
var $author$project$PressureWarning$describe = function (r) {
	var critical = r.hh === 2;
	return {
		av: (critical ? 'CRITICAL · IMPLOSION RISK' : 'PRESSURE ALARM') + (' · Rise above ' + ($elm$core$String$fromFloat(r.cs) + ' m')),
		ax: (r.h5 === 'orbit') && ((!$elm$core$Basics$isNaN(r.hh)) && ((!(!r.hh)) && (r.et === 'patrol'))),
		id: critical
	};
};
var $elm$json$Json$Decode$float = _Json_decodeFloat;
var $author$project$PressureWarning$pressureReading = _Platform_incomingPort(
	'pressureReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (station) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (status) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (limit) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (level) {
									return $elm$json$Json$Decode$succeed(
										{hh: level, cs: limit, et: status, h5: station});
								},
								A2($elm$json$Json$Decode$field, 'level', $elm$json$Json$Decode$float));
						},
						A2($elm$json$Json$Decode$field, 'limit', $elm$json$Json$Decode$float));
				},
				A2($elm$json$Json$Decode$field, 'status', $elm$json$Json$Decode$string));
		},
		A2($elm$json$Json$Decode$field, 'station', $elm$json$Json$Decode$string)));
var $author$project$PressureWarning$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2(
				{av: '', ax: false, id: false},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$PressureWarning$view,
		kC: F2(
			function (reading, _v1) {
				return _Utils_Tuple2(
					$author$project$PressureWarning$describe(reading),
					$elm$core$Platform$Cmd$none);
			}),
		lf: function (_v2) {
			return $author$project$PressureWarning$pressureReading($elm$core$Basics$identity);
		}
	});
var $elm$core$Platform$Sub$batch = _Platform_batch;
var $elm$core$Platform$Sub$none = $elm$core$Platform$Sub$batch(_List_Nil);
var $elm$html$Html$Attributes$type_ = $elm$html$Html$Attributes$stringProperty('type');
var $author$project$EngineTelegraph$AllStop = 2;
var $elm$core$Basics$negate = function (n) {
	return -n;
};
var $author$project$EngineTelegraph$settings = function (order) {
	switch (order) {
		case 0:
			return _Utils_Tuple2(
				'Ahead Full',
				{
					bl: 17,
					bn: $elm$core$Maybe$Just(false)
				});
		case 1:
			return _Utils_Tuple2(
				'Ahead Silent',
				{
					bl: 3,
					bn: $elm$core$Maybe$Just(true)
				});
		case 2:
			return _Utils_Tuple2(
				'All Stop',
				{bl: 0, bn: $elm$core$Maybe$Nothing});
		default:
			return _Utils_Tuple2(
				'Astern Full',
				{
					bl: -4,
					bn: $elm$core$Maybe$Just(false)
				});
	}
};
var $author$project$EngineTelegraph$AheadFull = 0;
var $author$project$EngineTelegraph$AsternFull = 3;
var $author$project$EngineTelegraph$AheadSilent = 1;
var $elm$json$Json$Encode$null = _Json_encodeNull;
var $elm$json$Json$Encode$float = _Json_wrap;
var $elm$core$Maybe$destruct = F3(
	function (_default, func, maybe) {
		if (!maybe.$) {
			var a = maybe.a;
			return func(a);
		} else {
			return _default;
		}
	});
var $author$project$EngineTelegraph$ringTelegraph = _Platform_outgoingPort(
	'ringTelegraph',
	function ($) {
		return $elm$json$Json$Encode$object(
			_List_fromArray(
				[
					_Utils_Tuple2(
					'lever',
					$elm$json$Json$Encode$float($.bl)),
					_Utils_Tuple2(
					'quiet',
					function ($) {
						return A3($elm$core$Maybe$destruct, $elm$json$Json$Encode$null, $elm$json$Json$Encode$bool, $);
					}($.bn))
				]));
	});
var $author$project$EngineTelegraph$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2(0, $elm$core$Platform$Cmd$none);
		},
		kb: function (_v1) {
			return A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('telegraph-buttons')
					]),
				A2(
					$elm$core$List$map,
					function (order) {
						return A2(
							$elm$html$Html$button,
							_List_fromArray(
								[
									$elm$html$Html$Attributes$type_('button'),
									$elm$html$Html$Events$onClick(order)
								]),
							_List_fromArray(
								[
									$elm$html$Html$text(
									$author$project$EngineTelegraph$settings(order).a)
								]));
					},
					_List_fromArray(
						[0, 1, 2, 3])));
		},
		kC: F2(
			function (order, _v2) {
				return _Utils_Tuple2(
					0,
					$author$project$EngineTelegraph$ringTelegraph(
						$author$project$EngineTelegraph$settings(order).b));
			}),
		lf: function (_v3) {
			return $elm$core$Platform$Sub$none;
		}
	});
var $author$project$TransferPrompt$Read = function (a) {
	return {$: 0, a: a};
};
var $elm$html$Html$p = _VirtualDom_node('p');
var $author$project$TransferPrompt$Give = function (a) {
	return {$: 1, a: a};
};
var $elm$html$Html$span = _VirtualDom_node('span');
var $elm$virtual_dom$VirtualDom$style = _VirtualDom_style;
var $elm$html$Html$Attributes$style = $elm$virtual_dom$VirtualDom$style;
var $author$project$TransferPrompt$view = function (r) {
	return A2(
		$elm$html$Html$div,
		_List_fromArray(
			[
				A2($elm$html$Html$Attributes$style, 'display', 'contents')
			]),
		_List_fromArray(
			[
				A2(
				$elm$html$Html$p,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('transfer-notice'),
						A2($elm$html$Html$Attributes$attribute, 'role', 'status'),
						$elm$html$Html$Attributes$hidden(r.cJ === '')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text(r.cJ)
					])),
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('transfer-confirm'),
						$elm$html$Html$Attributes$class('transfer-actions'),
						$elm$html$Html$Attributes$hidden(!r.ee)
					]),
				_List_fromArray(
					[
						A2(
						$elm$html$Html$span,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('transfer-question')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text(r.eW)
							])),
						A2(
						$elm$html$Html$button,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$type_('button'),
								$elm$html$Html$Attributes$id('apply-transfer'),
								$elm$html$Html$Events$onClick(
								$author$project$TransferPrompt$Give('apply'))
							]),
						_List_fromArray(
							[
								$elm$html$Html$text('Replace')
							])),
						A2(
						$elm$html$Html$button,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$type_('button'),
								$elm$html$Html$Attributes$id('cancel-transfer'),
								$elm$html$Html$Events$onClick(
								$author$project$TransferPrompt$Give('cancel'))
							]),
						_List_fromArray(
							[
								$elm$html$Html$text('Cancel')
							]))
					]))
			]));
};
var $author$project$TransferPrompt$Label = function (a) {
	return {$: 3, a: a};
};
var $elm$core$Maybe$map = F2(
	function (f, maybe) {
		if (!maybe.$) {
			var value = maybe.a;
			return $elm$core$Maybe$Just(
				f(value));
		} else {
			return $elm$core$Maybe$Nothing;
		}
	});
var $author$project$PatrolMission$Recon = 0;
var $author$project$PatrolMission$Convoy = 2;
var $author$project$PatrolMission$Shadow = 6;
var $author$project$PatrolMission$Survey = 9;
var $author$project$PatrolMission$SubHunt = 4;
var $author$project$PatrolMission$Transit = 5;
var $author$project$PatrolMission$Henhouse = 11;
var $author$project$PatrolMission$Honeypot = 12;
var $author$project$PatrolMission$BigKahuna = 3;
var $author$project$PatrolMission$Intercept = 1;
var $author$project$PatrolMission$Tiebreaker = 10;
var $author$project$PatrolMission$SurfaceRescue = 8;
var $author$project$PatrolMission$UnderseaRescue = 7;
var $author$project$PatrolMission$all = _List_fromArray(
	[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
var $elm$core$List$head = function (list) {
	if (list.b) {
		var x = list.a;
		var xs = list.b;
		return $elm$core$Maybe$Just(x);
	} else {
		return $elm$core$Maybe$Nothing;
	}
};
var $author$project$PatrolMission$Engage = 1;
var $author$project$PatrolMission$Observe = 0;
var $author$project$PatrolMission$Survive = {$: 3};
var $author$project$PatrolMission$Briefing = function (id) {
	return function (name) {
		return function (category) {
			return function (crewWatch) {
				return function (encounterOrders) {
					return function (playtime) {
						return function (description) {
							return function (_short) {
								return function (objective) {
									return function (earlyEnd) {
										return {dE: id, cn: name, km: _short, kM: category, kP: earlyEnd, eV: playtime, kW: crewWatch, kY: objective, k3: description, li: encounterOrders};
									};
								};
							};
						};
					};
				};
			};
		};
	};
};
var $author$project$PatrolMission$EndEarly = function (a) {
	return {$: 1, a: a};
};
var $author$project$PatrolMission$FleetLead = function (a) {
	return {$: 8, a: a};
};
var $author$project$PatrolMission$ReachGate = function (a) {
	return {$: 4, a: a};
};
var $author$project$PatrolMission$SinkShips = F2(
	function (a, b) {
		return {$: 1, a: a, b: b};
	});
var $author$project$PatrolCriteria$countWord = function (count) {
	switch (count) {
		case 1:
			return 'one';
		case 2:
			return 'two';
		case 3:
			return 'three';
		case 4:
			return 'four';
		case 5:
			return 'five';
		default:
			return $elm$core$String$fromInt(count);
	}
};
var $author$project$PatrolMission$NoEarlyEnd = {$: 0};
var $author$project$PatrolCriteria$separation = function (c) {
	return $elm$core$String$fromFloat(c.dw) + ('–' + ($elm$core$String$fromFloat(c.b7) + ' m'));
};
var $author$project$PatrolMission$Photographs = function (a) {
	return {$: 0, a: a};
};
var $author$project$PatrolMission$SinkCarrier = F2(
	function (a, b) {
		return {$: 2, a: a, b: b};
	});
var $author$project$PatrolMission$SurveyWreck = function (a) {
	return {$: 7, a: a};
};
var $author$project$PatrolMission$TargetsSunk = function (a) {
	return {$: 2, a: a};
};
var $author$project$PatrolMission$capitalized = function (words) {
	return _Utils_ap(
		$elm$core$String$toUpper(
			A2($elm$core$String$left, 1, words)),
		A2($elm$core$String$dropLeft, 1, words));
};
var $author$project$PatrolMission$RoutineWatch = 0;
var $author$project$PatrolMission$TrackQuietly = function (a) {
	return {$: 5, a: a};
};
var $author$project$PatrolMission$ProtectConvoy = F2(
	function (a, b) {
		return {$: 9, a: a, b: b};
	});
var $author$project$PatrolMission$TrackingShare = function (a) {
	return {$: 6, a: a};
};
var $author$project$PatrolCriteria$underseaRescue = {c0: $elm$core$Maybe$Nothing, dw: 30, jn: 0.6, b7: 75, f7: 9, dz: 5, gf: 145, gh: 105, gn: 8, gs: 0.08, gt: 8, gu: 90, gw: 110, dC: 9, gA: 22, gC: 240};
var $author$project$PatrolCriteria$surfaceRescue = _Utils_update(
	$author$project$PatrolCriteria$underseaRescue,
	{
		c0: $elm$core$Maybe$Just(
			{eZ: 0.35, fc: 15, fE: 2, f5: 860, f8: 500, gg: 220}),
		b7: 85,
		dz: 1,
		dC: 18
	});
var $author$project$PatrolMission$ActionStations = 1;
var $author$project$PatrolCriteria$convoyTracking = {ij: 30, iD: 4, i_: 15, jh: 27, jt: 150, lh: 4000};
var $author$project$PatrolCriteria$merchantPhotos = {i4: 2, jo: 2, jJ: 5};
var $author$project$PatrolCriteria$surveyCriteria = {k7: 3, fO: 45, jn: 3, f$: 0.5, gb: 32, gv: 100, jS: 55};
var $author$project$PatrolMission$DrawOutSquadron = {$: 10};
var $author$project$PatrolMission$NoPartialCredit = {$: 0};
var $author$project$PatrolMission$SurvivorsAboard = function (a) {
	return {$: 4, a: a};
};
var $author$project$PatrolMission$PhotographsTaken = function (a) {
	return {$: 1, a: a};
};
var $author$project$PatrolMission$RecoverSurvivors = function (a) {
	return {$: 6, a: a};
};
var $author$project$PatrolMission$carrierFatalHits = 2;
var $author$project$PatrolMission$CarrierFoundering = {$: 3};
var $author$project$PatrolCriteria$surveyDescription = function (c) {
	return 'Survey an old wreck on the reef shelf. Pass within ' + ($elm$core$String$fromFloat(c.gv) + (' m horizontally and ' + ($elm$core$String$fromFloat(c.gb) + (' m vertically at ' + ($elm$core$String$fromFloat(c.f$) + ('–' + ($elm$core$String$fromFloat(c.jn) + (' knots. Your sub scans automatically. Collect ' + ($elm$core$String$fromFloat(c.fO) + (' seconds across as many passes as you need, or take ' + ($author$project$PatrolCriteria$countWord(c.k7) + ' ROV photos from different sides. The cable reaches 100 m.')))))))))));
};
var $author$project$PatrolMission$ScanShareOrPhotographs = F2(
	function (a, b) {
		return {$: 5, a: a, b: b};
	});
var $author$project$PatrolMission$briefing = function (mission) {
	switch (mission) {
		case 0:
			return $author$project$PatrolMission$Briefing('recon')('A quiet observation')('RECONNAISSANCE')(0)(0)(
				{
					f: _Utils_Tuple2(13, 22),
					g: _Utils_Tuple2(8, 12)
				})('Photograph the briefed number of different merchant ships through your periscope. Leave the escort wondering if you were ever there.')('Photograph the merchant convoy')(
				$author$project$PatrolMission$Photographs($author$project$PatrolCriteria$merchantPhotos))(
				$author$project$PatrolMission$EndEarly(
					$author$project$PatrolMission$PhotographsTaken(1)));
		case 1:
			return $author$project$PatrolMission$Briefing('intercept')('The long way home')('INTERCEPTION')(1)(0)(
				{
					f: _Utils_Tuple2(15, 25),
					g: _Utils_Tuple2(10, 15)
				})('Intercept the briefed military freighter. Confirm her silhouette before firing. The fishing boats are neutral.')('Identify and sink the military freighter')(
				A2($author$project$PatrolMission$SinkShips, 'cobalt', _List_Nil))(
				$author$project$PatrolMission$EndEarly($author$project$PatrolMission$NoPartialCredit));
		case 2:
			return $author$project$PatrolMission$Briefing('seek-and-destroy')('Seek and Destroy: Convoy')('SEEK AND DESTROY')(1)(0)(
				{
					f: _Utils_Tuple2(18, 30),
					g: _Utils_Tuple2(12, 18)
				})('Find the escorted convoy and sink all three military transports. Fishing boats are neutral. Surface at extraction when the convoy is down.')('Find and sink three military transports')(
				A2(
					$author$project$PatrolMission$SinkShips,
					'cobalt',
					_List_fromArray(
						['meridian', 'alder'])))(
				$author$project$PatrolMission$EndEarly(
					$author$project$PatrolMission$TargetsSunk(1)));
		case 3:
			return $author$project$PatrolMission$Briefing('big-kahuna')('Big Kahuna')('CARRIER HUNT')(1)(0)(
				{
					f: _Utils_Tuple2(15, 26),
					g: _Utils_Tuple2(10, 16)
				})(
				'Fleet carrier Solstice is sailing with a small escort. They are not expecting you. ' + ($author$project$PatrolMission$capitalized(
					$author$project$PatrolCriteria$countWord($author$project$PatrolMission$carrierFatalHits)) + ' direct torpedo hits will start her sinking. Further hits shorten the wait. Her fighters can launch as soon as the alarm goes up. Surface at extraction to bring your crew home.'))('Sink the carrier and return to extraction')(
				A2($author$project$PatrolMission$SinkCarrier, 'solstice', $author$project$PatrolMission$carrierFatalHits))(
				$author$project$PatrolMission$EndEarly($author$project$PatrolMission$CarrierFoundering));
		case 4:
			return $author$project$PatrolMission$Briefing('seek-and-destroy-sub')('Seek and Destroy: Sub')('SUBMARINE HUNT')(1)(0)(
				{
					f: _Utils_Tuple2(16, 30),
					g: _Utils_Tuple2(10, 18)
				})('Find the hostile submarine. A second sub may be in the area. Sink what you can and surface at extraction to survive the patrol.')('Hunt enemy submarines or withdraw to extraction')($author$project$PatrolMission$Survive)($author$project$PatrolMission$NoEarlyEnd);
		case 5:
			return $author$project$PatrolMission$Briefing('sneaky-seamen')('Sneaky Seamen')('COVERT TRANSIT')(0)(1)(
				{
					f: _Utils_Tuple2(14, 27),
					g: _Utils_Tuple2(10, 18)
				})('Cross from Gate A to Gate B through a convoy patrol. At least one submarine is listening. Reach the far gate at any depth and bring your crew through alive.')('Cross the patrol area to Gate B')(
				$author$project$PatrolMission$ReachGate(200))($author$project$PatrolMission$NoEarlyEnd);
		case 6:
			return $author$project$PatrolMission$Briefing('shadow')('Just passing through')('SURVEILLANCE')(0)(0)(
				{
					f: _Utils_Tuple2(13, 23),
					g: _Utils_Tuple2(8, 12)
				})(
				'Quietly track the convoy inside ' + ($elm$core$String$fromFloat($author$project$PatrolCriteria$convoyTracking.lh / 1000) + ' km. Bring the traffic intelligence home.'))('Quietly track the convoy')(
				$author$project$PatrolMission$TrackQuietly($author$project$PatrolCriteria$convoyTracking))(
				$author$project$PatrolMission$EndEarly(
					$author$project$PatrolMission$TrackingShare(0.5)));
		case 7:
			return $author$project$PatrolMission$Briefing('undersea-rescue')('Someone is still knocking')('UNDERSEA RESCUE')(0)(0)(
				{
					f: _Utils_Tuple2(16, 30),
					g: _Utils_Tuple2(8, 14)
				})(
				'A disabled submarine lies on the reef shelf. Hold ' + ($author$project$PatrolCriteria$separation($author$project$PatrolCriteria$underseaRescue) + (' from her at rescue depth, below ' + ($elm$core$String$fromFloat($author$project$PatrolCriteria$underseaRescue.jn) + ' knots, while divers assess and recover survivors. Hostile patrols may still be nearby.'))))('Hold at the wreck; recover survivors')(
				$author$project$PatrolMission$RecoverSurvivors($author$project$PatrolCriteria$underseaRescue))(
				$author$project$PatrolMission$EndEarly(
					$author$project$PatrolMission$SurvivorsAboard(1)));
		case 8:
			return $author$project$PatrolMission$Briefing('surface-rescue')('A light in the swell')('SURFACE RESCUE')(0)(0)(
				{
					f: _Utils_Tuple2(14, 25),
					g: _Utils_Tuple2(7, 12)
				})(
				'A damaged research vessel is sinking. Surface and hold ' + ($author$project$PatrolCriteria$separation($author$project$PatrolCriteria$surfaceRescue) + (' away, below ' + ($elm$core$String$fromFloat($author$project$PatrolCriteria$surfaceRescue.jn) + ' knots. One launch brings up to two survivors aboard per trip. Enemy gunfire or ramming may force you to move.'))))('Surface beside the casualty; hold position')(
				$author$project$PatrolMission$RecoverSurvivors($author$project$PatrolCriteria$surfaceRescue))(
				$author$project$PatrolMission$EndEarly(
					$author$project$PatrolMission$SurvivorsAboard(1)));
		case 9:
			return $author$project$PatrolMission$Briefing('survey')('What the sea remembers')('WRECK SURVEY')(0)(0)(
				{
					f: _Utils_Tuple2(16, 26),
					g: _Utils_Tuple2(8, 12)
				})(
				$author$project$PatrolCriteria$surveyDescription($author$project$PatrolCriteria$surveyCriteria))(
				'Scan the wreck or take ' + ($elm$core$String$fromInt($author$project$PatrolCriteria$surveyCriteria.k7) + ' ROV photographs'))(
				$author$project$PatrolMission$SurveyWreck($author$project$PatrolCriteria$surveyCriteria))(
				$author$project$PatrolMission$EndEarly(
					A2($author$project$PatrolMission$ScanShareOrPhotographs, 0.5, 1)));
		case 10:
			return $author$project$PatrolMission$Briefing('tiebreaker')('Tiebreaker')('FLEET ACTION')(1)(1)(
				{
					f: _Utils_Tuple2(15, 28),
					g: _Utils_Tuple2(8, 15)
				})('Two fleets are already exchanging fire. Each has three ships and one submarine. Your chart shows the areas assigned to our units before the battle. Ping or look for fresh evidence before committing a torpedo. Give our fleet a two-vessel lead, excluding your own sub. Once command opens extraction, you may leave or stay to help.')('Give the friendly fleet a two-vessel lead')(
				$author$project$PatrolMission$FleetLead(2))($author$project$PatrolMission$NoEarlyEnd);
		case 12:
			return $author$project$PatrolMission$Briefing('honeypot')('Honeypot')('AIR AMBUSH')(1)(1)(
				{
					f: _Utils_Tuple2(5, 10),
					g: _Utils_Tuple2(5, 10)
				})('Surface away from the warships so their aircraft reach you first. At 100% suspicion your relief flight is three minutes out. Duck below the surface to evade incoming fire, then come back up before suspicion falls below 50%. You can use the deck gun against aircraft for a bonus.')('Draw out the enemy and survive until the relief flight clears the area')($author$project$PatrolMission$DrawOutSquadron)($author$project$PatrolMission$NoEarlyEnd);
		default:
			return $author$project$PatrolMission$Briefing('wolf-in-the-henhouse')('Wolf in the Henhouse')('CONVOY DEFENSE')(0)(1)(
				{
					f: _Utils_Tuple2(11, 22),
					g: _Utils_Tuple2(6, 12)
				})('Plover is already on the bottom. A submarine is hunting the rest of our convoy. Surface near the ships to be hailed, then keep the signaling ship in your periscope or tower binoculars. Her lamp repeats an estimate. Your listeners may be able to match it to a bearing. You can also hunt on your own. Sink the hunter before two more friendly vessels go down.')('Sink the hunter before two more convoy losses')(
				A2($author$project$PatrolMission$ProtectConvoy, 'wolf', 2))($author$project$PatrolMission$NoEarlyEnd);
	}
};
var $author$project$PatrolMission$fromId = function (id) {
	return $elm$core$List$head(
		A2(
			$elm$core$List$filter,
			function (mission) {
				return _Utils_eq(
					$author$project$PatrolMission$briefing(mission).dE,
					id);
			},
			$author$project$PatrolMission$all));
};
var $elm$core$Bitwise$and = _Bitwise_and;
var $elm$core$Bitwise$shiftRightBy = _Bitwise_shiftRightBy;
var $elm$core$String$repeatHelp = F3(
	function (n, chunk, result) {
		return (n <= 0) ? result : A3(
			$elm$core$String$repeatHelp,
			n >> 1,
			_Utils_ap(chunk, chunk),
			(!(n & 1)) ? result : _Utils_ap(result, chunk));
	});
var $elm$core$String$repeat = F2(
	function (n, chunk) {
		return A3($elm$core$String$repeatHelp, n, chunk, '');
	});
var $elm$core$String$cons = _String_cons;
var $elm$core$String$fromChar = function (_char) {
	return A2($elm$core$String$cons, _char, '');
};
var $elm$core$String$padLeft = F3(
	function (n, _char, string) {
		return _Utils_ap(
			A2(
				$elm$core$String$repeat,
				n - $elm$core$String$length(string),
				$elm$core$String$fromChar(_char)),
			string);
	});
var $author$project$Sim$Math$isZero = function (x) {
	return (!$elm$core$Basics$isNaN(x)) && (!x);
};
var $author$project$Sim$Math$abs = function (x) {
	return (x < 0) ? (-x) : ($author$project$Sim$Math$isZero(x) ? 0 : x);
};
var $elm$core$Basics$isInfinite = _Basics_isInfinite;
var $author$project$Sim$Math$largestMultiple = F2(
	function (y, r) {
		var grow = function (t) {
			grow:
			while (true) {
				if ((_Utils_cmp(t * 2, r) < 1) && (!$elm$core$Basics$isInfinite(t * 2))) {
					var $temp$t = t * 2;
					t = $temp$t;
					continue grow;
				} else {
					return t;
				}
			}
		};
		return grow(y);
	});
var $author$project$Sim$Math$remainder = F2(
	function (x, y) {
		if ($elm$core$Basics$isNaN(x) || ($elm$core$Basics$isNaN(y) || ($elm$core$Basics$isInfinite(x) || $author$project$Sim$Math$isZero(y)))) {
			return 0 / 0;
		} else {
			if ($elm$core$Basics$isInfinite(y) || $author$project$Sim$Math$isZero(x)) {
				return x;
			} else {
				var target = $author$project$Sim$Math$abs(y);
				var reduce = function (r) {
					reduce:
					while (true) {
						if (_Utils_cmp(r, target) < 0) {
							return r;
						} else {
							var $temp$r = r - A2($author$project$Sim$Math$largestMultiple, target, r);
							r = $temp$r;
							continue reduce;
						}
					}
				};
				var magnitude = reduce(
					$author$project$Sim$Math$abs(x));
				return (x < 0) ? (-magnitude) : magnitude;
			}
		}
	});
var $author$project$TransferSave$slotClock = function (seconds) {
	return $elm$core$String$fromInt(
		$elm$core$Basics$floor(seconds / 60)) + (':' + A3(
		$elm$core$String$padLeft,
		2,
		'0',
		$elm$core$String$fromInt(
			$elm$core$Basics$floor(
				A2(
					$author$project$Sim$Math$remainder,
					$elm$core$Basics$floor(seconds),
					60)))));
};
var $author$project$TransferSave$labels = function (facts) {
	return A2(
		$elm$core$Maybe$map,
		function (mission) {
			var name = $author$project$PatrolMission$briefing(mission).cn;
			var patrolTitle = 'Captain ' + (facts.kF + (' · ' + name));
			return {
				g3: A2(
					$elm$core$Maybe$map,
					function (time) {
						return patrolTitle + (' · ' + ($author$project$TransferSave$slotClock(time) + (' · Seed ' + $elm$core$String$fromInt(facts.dO))));
					},
					facts.bi),
				hD: patrolTitle,
				hT: name
			};
		},
		$author$project$PatrolMission$fromId(facts.hT));
};
var $elm$json$Json$Decode$int = _Json_decodeInt;
var $elm$json$Json$Decode$value = _Json_decodeValue;
var $elm$json$Json$Decode$keyValuePairs = _Json_decodeKeyValuePairs;
var $author$project$Sim$SaveCodec$object = $elm$json$Json$Decode$keyValuePairs($elm$json$Json$Decode$value);
var $elm$json$Json$Decode$fail = _Json_fail;
var $author$project$Sim$SaveCodec$checked = F2(
	function (predicate, decoder) {
		return A2(
			$elm$json$Json$Decode$andThen,
			function (value) {
				return predicate(value) ? $elm$json$Json$Decode$succeed(value) : $elm$json$Json$Decode$fail('Value outside the save format');
			},
			decoder);
	});
var $elm$core$Basics$always = F2(
	function (a, _v0) {
		return a;
	});
var $author$project$Sim$SaveCodec$require = F2(
	function (field, decoder) {
		return A3($elm$json$Json$Decode$map2, $elm$core$Basics$always, decoder, field);
	});
var $author$project$TransferSave$slotCount = 6;
var $author$project$TransferSave$slot = A2(
	$author$project$Sim$SaveCodec$require,
	$author$project$Sim$SaveCodec$object,
	A2(
		$elm$json$Json$Decode$field,
		'id',
		A2(
			$author$project$Sim$SaveCodec$checked,
			function (id) {
				return (1 <= id) && (_Utils_cmp(id, $author$project$TransferSave$slotCount) < 1);
			},
			$elm$json$Json$Decode$int)));
var $elm$core$List$any = F2(
	function (isOkay, list) {
		any:
		while (true) {
			if (!list.b) {
				return false;
			} else {
				var x = list.a;
				var xs = list.b;
				if (isOkay(x)) {
					return true;
				} else {
					var $temp$isOkay = isOkay,
						$temp$list = xs;
					isOkay = $temp$isOkay;
					list = $temp$list;
					continue any;
				}
			}
		}
	});
var $elm$core$List$member = F2(
	function (x, xs) {
		return A2(
			$elm$core$List$any,
			function (a) {
				return _Utils_eq(a, x);
			},
			xs);
	});
var $author$project$TransferSave$oneOf = function (choices) {
	return A2(
		$author$project$Sim$SaveCodec$checked,
		function (value) {
			return A2($elm$core$List$member, value, choices);
		},
		$elm$json$Json$Decode$string);
};
var $author$project$Sim$Environment$timeIds = _List_fromArray(
	['dawn', 'day', 'dusk', 'night']);
var $elm$core$Basics$composeL = F3(
	function (g, f, x) {
		return g(
			f(x));
	});
var $author$project$Sim$Environment$Rain = 2;
var $author$project$Sim$Environment$Clear = 0;
var $author$project$Sim$Environment$Foggy = 4;
var $author$project$Sim$Environment$Storm = 3;
var $author$project$Sim$Environment$Cloudy = 1;
var $author$project$Sim$Environment$weatherIds = function () {
	var from = function (id) {
		return A2(
			$elm$core$List$cons,
			id,
			function () {
				switch (id) {
					case 0:
						return from(1);
					case 1:
						return from(2);
					case 2:
						return from(3);
					case 3:
						return from(4);
					default:
						return _List_Nil;
				}
			}());
	};
	return from(0);
}();
var $author$project$Sim$Environment$weatherIdName = function (id) {
	switch (id) {
		case 0:
			return 'clear';
		case 1:
			return 'cloudy';
		case 2:
			return 'rain';
		case 3:
			return 'storm';
		default:
			return 'fog';
	}
};
var $author$project$TransferSave$setup = A2(
	$author$project$Sim$SaveCodec$require,
	$author$project$Sim$SaveCodec$object,
	A2(
		$author$project$Sim$SaveCodec$require,
		A2(
			$elm$json$Json$Decode$at,
			_List_fromArray(
				['conditions', 'weather']),
			$author$project$TransferSave$oneOf(
				A2(
					$elm$core$List$cons,
					'random',
					A2($elm$core$List$map, $author$project$Sim$Environment$weatherIdName, $author$project$Sim$Environment$weatherIds)))),
		A2(
			$author$project$Sim$SaveCodec$require,
			A2(
				$elm$json$Json$Decode$at,
				_List_fromArray(
					['conditions', 'timeOfDay']),
				$author$project$TransferSave$oneOf(
					A2($elm$core$List$cons, 'random', $author$project$Sim$Environment$timeIds))),
			A2(
				$author$project$Sim$SaveCodec$require,
				A2(
					$elm$json$Json$Decode$at,
					_List_fromArray(
						['conditions', 'changing']),
					$elm$json$Json$Decode$bool),
				A2(
					$author$project$Sim$SaveCodec$require,
					A2($elm$json$Json$Decode$field, 'conditions', $author$project$Sim$SaveCodec$object),
					A2(
						$author$project$Sim$SaveCodec$require,
						A2(
							$elm$json$Json$Decode$field,
							'defaultCaptain',
							A2(
								$author$project$Sim$SaveCodec$checked,
								A2($elm$core$Basics$composeL, $elm$core$Basics$not, $elm$core$String$isEmpty),
								$elm$json$Json$Decode$string)),
						A2(
							$author$project$Sim$SaveCodec$require,
							A2(
								$elm$json$Json$Decode$field,
								'captain',
								A2(
									$author$project$Sim$SaveCodec$checked,
									function (name) {
										return $elm$core$String$length(name) <= 100;
									},
									$elm$json$Json$Decode$string)),
							A2(
								$author$project$Sim$SaveCodec$require,
								A2($elm$json$Json$Decode$field, 'seed', $elm$json$Json$Decode$string),
								A2(
									$elm$json$Json$Decode$field,
									'mission',
									A2(
										$author$project$Sim$SaveCodec$checked,
										function (id) {
											return !_Utils_eq(
												$author$project$PatrolMission$fromId(id),
												$elm$core$Maybe$Nothing);
										},
										$elm$json$Json$Decode$string))))))))));
var $author$project$TransferSave$backup = A2(
	$author$project$Sim$SaveCodec$require,
	$author$project$Sim$SaveCodec$object,
	A2(
		$author$project$Sim$SaveCodec$require,
		A2($elm$json$Json$Decode$field, 'localStorage', $author$project$Sim$SaveCodec$object),
		A2(
			$author$project$Sim$SaveCodec$require,
			A2(
				$elm$json$Json$Decode$field,
				'slots',
				A2(
					$author$project$Sim$SaveCodec$checked,
					function (slots) {
						return _Utils_cmp(
							$elm$core$List$length(slots),
							$author$project$TransferSave$slotCount) < 1;
					},
					$elm$json$Json$Decode$list($elm$json$Json$Decode$value))),
			A2($elm$json$Json$Decode$field, 'started', $elm$json$Json$Decode$bool))));
var $author$project$TransferSave$version = 1;
var $author$project$TransferSave$header = function (kind) {
	return A2(
		$author$project$Sim$SaveCodec$require,
		$author$project$Sim$SaveCodec$object,
		A2(
			$author$project$Sim$SaveCodec$require,
			A2(
				$elm$json$Json$Decode$field,
				'version',
				A2(
					$author$project$Sim$SaveCodec$checked,
					$elm$core$Basics$eq($author$project$TransferSave$version),
					$elm$json$Json$Decode$float)),
			A2(
				$elm$json$Json$Decode$field,
				'format',
				$author$project$TransferSave$oneOf(
					_List_fromArray(
						['Quiet Depths ' + kind])))));
};
var $author$project$ImageData$base64 = function (c) {
	return (('A' <= c) && (c <= 'Z')) || ((('a' <= c) && (c <= 'z')) || ((('0' <= c) && (c <= '9')) || ((c === '+') || ((c === '/') || (c === '=')))));
};
var $author$project$ImageData$valid = function (value) {
	var plate = function (mime) {
		var prefix = 'data:image/' + (mime + ';base64,');
		var width = $elm$core$String$length(prefix);
		return A2($elm$core$String$startsWith, prefix, value) && ((_Utils_cmp(
			$elm$core$String$length(value),
			width) > 0) && A2(
			$elm$core$String$all,
			$author$project$ImageData$base64,
			A2($elm$core$String$dropLeft, width, value)));
	};
	return A2(
		$elm$core$List$any,
		plate,
		_List_fromArray(
			['jpeg', 'png', 'webp']));
};
var $author$project$TransferSave$image = A2(
	$author$project$Sim$SaveCodec$checked,
	function (value) {
		return (value === '') || $author$project$ImageData$valid(value);
	},
	$elm$json$Json$Decode$string);
var $author$project$TransferSave$patrol = A2(
	$author$project$Sim$SaveCodec$require,
	$author$project$Sim$SaveCodec$object,
	A2(
		$author$project$Sim$SaveCodec$require,
		A2($elm$json$Json$Decode$field, 'image', $author$project$TransferSave$image),
		A2(
			$author$project$Sim$SaveCodec$require,
			A2($elm$json$Json$Decode$field, 'patrol', $author$project$Sim$SaveCodec$object),
			A2(
				$elm$json$Json$Decode$field,
				'label',
				A2(
					$author$project$Sim$SaveCodec$checked,
					function (label) {
						return $elm$core$String$length(label) <= 500;
					},
					$elm$json$Json$Decode$string)))));
var $elm$json$Json$Decode$decodeValue = _Json_run;
var $author$project$TransferSave$failure = F3(
	function (message, decoder, value) {
		var _v0 = A2($elm$json$Json$Decode$decodeValue, decoder, value);
		if (!_v0.$) {
			return $elm$core$Maybe$Nothing;
		} else {
			return $elm$core$Maybe$Just(message);
		}
	});
var $author$project$TransferSave$invalid = function (part) {
	return $author$project$TransferSave$failure('Invalid ' + (part + '. No changes made.'));
};
var $elm$json$Json$Decode$map3 = _Json_map3;
var $elm$json$Json$Decode$map4 = _Json_map4;
var $elm$core$Basics$ge = _Utils_ge;
var $author$project$Sim$SaveFields$integer = function (v) {
	return (!$elm$core$Basics$isInfinite(v)) && _Utils_eq(
		$elm$core$Basics$floor(v),
		v);
};
var $author$project$Sim$SaveFields$safeInteger = function (v) {
	return $author$project$Sim$SaveFields$integer(v) && ($author$project$Sim$Math$abs(v) <= 9007199254740991);
};
var $author$project$ServiceRecords$count = A2(
	$elm$json$Json$Decode$map,
	$elm$core$Basics$floor,
	A2(
		$author$project$Sim$SaveCodec$checked,
		function (n) {
			return (n >= 0) && $author$project$Sim$SaveFields$safeInteger(n);
		},
		$elm$json$Json$Decode$float));
var $author$project$ServiceRecords$Counts = F4(
	function (ships, submarines, civiliansRescued, aircraftDowned) {
		return {kl: ships, k2: submarines, jI: aircraftDowned, jT: civiliansRescued};
	});
var $elm$json$Json$Decode$oneOf = _Json_oneOf;
var $author$project$Sim$SaveCodec$optional = F2(
	function (key, valueDecoder) {
		return A2(
			$elm$json$Json$Decode$andThen,
			function (present) {
				return present ? A2(
					$elm$json$Json$Decode$map,
					$elm$core$Maybe$Just,
					A2($elm$json$Json$Decode$field, key, valueDecoder)) : $elm$json$Json$Decode$succeed($elm$core$Maybe$Nothing);
			},
			$elm$json$Json$Decode$oneOf(
				_List_fromArray(
					[
						A2(
						$elm$json$Json$Decode$map,
						function (_v0) {
							return true;
						},
						A2($elm$json$Json$Decode$field, key, $elm$json$Json$Decode$value)),
						$elm$json$Json$Decode$succeed(false)
					])));
	});
var $elm$core$Maybe$withDefault = F2(
	function (_default, maybe) {
		if (!maybe.$) {
			var value = maybe.a;
			return value;
		} else {
			return _default;
		}
	});
var $author$project$ServiceRecords$decoder = A2(
	$author$project$Sim$SaveCodec$require,
	$author$project$Sim$SaveCodec$object,
	A5(
		$elm$json$Json$Decode$map4,
		$author$project$ServiceRecords$Counts,
		A2($elm$json$Json$Decode$field, 'ships', $author$project$ServiceRecords$count),
		A2($elm$json$Json$Decode$field, 'submarines', $author$project$ServiceRecords$count),
		A2(
			$elm$json$Json$Decode$map,
			$elm$core$Maybe$withDefault(0),
			A2($author$project$Sim$SaveCodec$optional, 'civiliansRescued', $author$project$ServiceRecords$count)),
		A2(
			$elm$json$Json$Decode$map,
			$elm$core$Maybe$withDefault(0),
			A2($author$project$Sim$SaveCodec$optional, 'aircraftDowned', $author$project$ServiceRecords$count))));
var $author$project$TransferSave$outcomePrefix = 'quiet-depths-patrol-outcome-v1:';
var $author$project$TransferSave$outcomeKey = function (key) {
	var id = A2(
		$elm$core$String$dropLeft,
		$elm$core$String$length($author$project$TransferSave$outcomePrefix),
		key);
	return ($elm$core$String$length(id) === 32) && A2(
		$elm$core$String$all,
		function (c) {
			return $elm$core$Char$isDigit(c) || (('a' <= c) && (c <= 'f'));
		},
		id);
};
var $elm$core$List$all = F2(
	function (isOkay, list) {
		return !A2(
			$elm$core$List$any,
			A2($elm$core$Basics$composeL, $elm$core$Basics$not, isOkay),
			list);
	});
var $elm$core$Result$map = F2(
	function (func, ra) {
		if (!ra.$) {
			var a = ra.a;
			return $elm$core$Result$Ok(
				func(a));
		} else {
			var e = ra.a;
			return $elm$core$Result$Err(e);
		}
	});
var $elm$core$String$foldr = _String_foldr;
var $elm$core$String$toList = function (string) {
	return A3($elm$core$String$foldr, $elm$core$List$cons, _List_Nil, string);
};
var $elm$core$Char$fromCode = _Char_fromCode;
var $author$project$Shortcuts$letters = A2(
	$elm$core$List$map,
	function (n) {
		return 'Key' + $elm$core$String$fromChar(
			$elm$core$Char$fromCode(n));
	},
	A2(
		$elm$core$List$range,
		$elm$core$Char$toCode('A'),
		$elm$core$Char$toCode('Z')));
var $author$project$Shortcuts$allowed = function (key) {
	var numbered = function (prefix) {
		if (A2($elm$core$String$startsWith, prefix, key)) {
			var _v0 = $elm$core$String$toList(
				A2(
					$elm$core$String$dropLeft,
					$elm$core$String$length(prefix),
					key));
			if (_v0.b && (!_v0.b.b)) {
				var digit = _v0.a;
				return $elm$core$Char$isDigit(digit);
			} else {
				return false;
			}
		} else {
			return false;
		}
	};
	return A2($elm$core$List$member, key, $author$project$Shortcuts$letters) || (numbered('Digit') || (numbered('Numpad') || A2(
		$elm$core$List$member,
		key,
		_List_fromArray(
			['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Escape', 'BracketLeft', 'BracketRight', 'Minus', 'Equal']))));
};
var $author$project$Shortcuts$Rov = 2;
var $author$project$Shortcuts$Shared = 0;
var $author$project$Shortcuts$Control = F4(
	function (id, defaultKey, label, scope) {
		return {dE: id, hg: label, cx: scope, i$: defaultKey};
	});
var $author$project$Shortcuts$Submarine = 1;
var $author$project$Shortcuts$catalog = function () {
	var controls = function (scope) {
		return $elm$core$List$map(
			function (_v0) {
				var key = _v0.a;
				var label = _v0.b;
				return A4($author$project$Shortcuts$Control, key, key, label, scope);
			});
	};
	return _Utils_ap(
		A2(
			controls,
			0,
			_List_fromArray(
				[
					_Utils_Tuple2('Escape', 'Pause or resume'),
					_Utils_Tuple2('KeyV', 'External orbit camera'),
					_Utils_Tuple2('Digit1', 'Periscope'),
					_Utils_Tuple2('Digit2', 'Sonar'),
					_Utils_Tuple2('Digit3', 'Chart'),
					_Utils_Tuple2('Digit4', 'ROV'),
					_Utils_Tuple2('Digit5', 'Conning tower'),
					_Utils_Tuple2('Digit6', 'Deck gun'),
					_Utils_Tuple2('Digit7', 'Photos'),
					_Utils_Tuple2('KeyJ', 'Fire deck gun'),
					_Utils_Tuple2('KeyP', 'Raise or lower periscope'),
					_Utils_Tuple2('KeyF', 'Photograph'),
					_Utils_Tuple2('KeyG', 'Active sonar ping'),
					_Utils_Tuple2('KeyR', 'Silent running')
				])),
		_Utils_ap(
			A2(
				controls,
				1,
				_List_fromArray(
					[
						_Utils_Tuple2('KeyW', 'Sub throttle up'),
						_Utils_Tuple2('KeyS', 'Sub throttle down'),
						_Utils_Tuple2('KeyA', 'Sub turn port'),
						_Utils_Tuple2('KeyD', 'Sub turn starboard'),
						_Utils_Tuple2('Space', 'Sub rise'),
						_Utils_Tuple2('KeyC', 'Sub dive')
					])),
			_List_fromArray(
				[
					A4($author$project$Shortcuts$Control, 'rovPitchUp', 'KeyW', 'ROV nose up', 2),
					A4($author$project$Shortcuts$Control, 'rovPitchDown', 'KeyS', 'ROV nose down', 2),
					A4($author$project$Shortcuts$Control, 'rovLeft', 'KeyA', 'ROV turn left', 2),
					A4($author$project$Shortcuts$Control, 'rovRight', 'KeyD', 'ROV turn right', 2),
					A4($author$project$Shortcuts$Control, 'rovFaster', 'ArrowUp', 'ROV throttle up', 2),
					A4($author$project$Shortcuts$Control, 'rovSlower', 'ArrowDown', 'ROV throttle down', 2),
					A4($author$project$Shortcuts$Control, 'rovStop', 'Space', 'ROV all-stop', 2)
				])));
}();
var $elm$core$Result$withDefault = F2(
	function (def, result) {
		if (!result.$) {
			var a = result.a;
			return a;
		} else {
			return def;
		}
	});
var $author$project$Shortcuts$validSaved = function (raw) {
	var ids = A2(
		$elm$core$List$map,
		function ($) {
			return $.dE;
		},
		$author$project$Shortcuts$catalog);
	var valid = function (_v0) {
		var id = _v0.a;
		var value = _v0.b;
		return A2($elm$core$List$member, id, ids) && A2(
			$elm$core$Result$withDefault,
			false,
			A2(
				$elm$core$Result$map,
				$author$project$Shortcuts$allowed,
				A2($elm$json$Json$Decode$decodeValue, $elm$json$Json$Decode$string, value)));
	};
	return A2(
		$elm$core$Result$withDefault,
		false,
		A2(
			$elm$core$Result$map,
			$elm$core$List$all(valid),
			A2(
				$elm$json$Json$Decode$decodeValue,
				$elm$json$Json$Decode$keyValuePairs($elm$json$Json$Decode$value),
				raw)));
};
var $author$project$TransferSave$ownsStorage = $elm$core$String$startsWith('quiet-depths-');
var $author$project$PhotoArchive$limit = 24;
var $author$project$PhotoArchive$archive = A2(
	$author$project$Sim$SaveCodec$checked,
	function (photos) {
		return _Utils_cmp(
			$elm$core$List$length(photos),
			$author$project$PhotoArchive$limit) < 1;
	},
	$elm$json$Json$Decode$list($elm$json$Json$Decode$value));
var $author$project$Sim$SaveFields$finite = A2(
	$elm$json$Json$Decode$andThen,
	function (v) {
		return ($elm$core$Basics$isNaN(v) || $elm$core$Basics$isInfinite(v)) ? $elm$json$Json$Decode$fail('not finite') : $elm$json$Json$Decode$succeed(v);
	},
	$elm$json$Json$Decode$float);
var $author$project$PhotoArchive$imageLength = A2(
	$author$project$Sim$SaveCodec$require,
	A2(
		$elm$json$Json$Decode$field,
		'takenAt',
		A2(
			$author$project$Sim$SaveCodec$checked,
			function (time) {
				return time >= 0;
			},
			$author$project$Sim$SaveFields$finite)),
	A2(
		$author$project$Sim$SaveCodec$require,
		A2(
			$elm$json$Json$Decode$field,
			'source',
			A2(
				$author$project$Sim$SaveCodec$checked,
				function (source) {
					return A2(
						$elm$core$List$member,
						source,
						_List_fromArray(
							['scope', 'drone', 'satellite']));
				},
				$elm$json$Json$Decode$string)),
		A2(
			$elm$json$Json$Decode$map,
			$elm$core$String$length,
			A2(
				$elm$json$Json$Decode$field,
				'image',
				A2(
					$author$project$Sim$SaveCodec$checked,
					function (image) {
						return ($elm$core$String$length(image) < 300000) && $author$project$ImageData$valid(image);
					},
					$elm$json$Json$Decode$string)))));
var $author$project$PhotoArchive$validLibrary = function (value) {
	return A2(
		$elm$core$Result$withDefault,
		false,
		A2(
			$elm$core$Result$map,
			$elm$core$Basics$always(true),
			A2(
				$elm$json$Json$Decode$decodeValue,
				A2(
					$elm$json$Json$Decode$andThen,
					function (_v0) {
						return $elm$json$Json$Decode$list($author$project$PhotoArchive$imageLength);
					},
					$author$project$PhotoArchive$archive),
				value)));
};
var $author$project$ServiceRecords$storagePrefix = 'quiet-depths-service-record-v1:';
var $author$project$CaptainService$Outcome = F3(
	function (captain, won, partial) {
		return {j5: won, kF: captain, hW: partial};
	});
var $author$project$CaptainService$outcomeDecoder = function (canonical) {
	return A2(
		$author$project$Sim$SaveCodec$require,
		$author$project$Sim$SaveCodec$object,
		A2(
			$author$project$Sim$SaveCodec$checked,
			function (outcome) {
				return !(outcome.j5 && outcome.hW);
			},
			A4(
				$elm$json$Json$Decode$map3,
				F3(
					function (name, won, partial) {
						return A3(
							$author$project$CaptainService$Outcome,
							name,
							won,
							_Utils_eq(
								partial,
								$elm$core$Maybe$Just(true)));
					}),
				A2(
					$elm$json$Json$Decode$field,
					'captain',
					A2(
						$author$project$Sim$SaveCodec$checked,
						function (name) {
							return (name !== '') && _Utils_eq(name, canonical);
						},
						$elm$json$Json$Decode$string)),
				A2($elm$json$Json$Decode$field, 'won', $elm$json$Json$Decode$bool),
				A2($author$project$Sim$SaveCodec$optional, 'partial', $elm$json$Json$Decode$bool))));
};
var $author$project$TransferSave$photoArchiveKey = 'quiet-depths-photos-v1';
var $elm$core$Basics$compare = _Utils_compare;
var $elm$core$Dict$get = F2(
	function (targetKey, dict) {
		get:
		while (true) {
			if (dict.$ === -2) {
				return $elm$core$Maybe$Nothing;
			} else {
				var key = dict.b;
				var value = dict.c;
				var left = dict.d;
				var right = dict.e;
				var _v1 = A2($elm$core$Basics$compare, targetKey, key);
				switch (_v1) {
					case 0:
						var $temp$targetKey = targetKey,
							$temp$dict = left;
						targetKey = $temp$targetKey;
						dict = $temp$dict;
						continue get;
					case 1:
						return $elm$core$Maybe$Just(value);
					default:
						var $temp$targetKey = targetKey,
							$temp$dict = right;
						targetKey = $temp$targetKey;
						dict = $temp$dict;
						continue get;
				}
			}
		}
	});
var $elm$core$Dict$RBEmpty_elm_builtin = {$: -2};
var $elm$core$Dict$empty = $elm$core$Dict$RBEmpty_elm_builtin;
var $elm$core$Dict$Black = 1;
var $elm$core$Dict$Red = 0;
var $elm$core$Dict$RBNode_elm_builtin = F5(
	function (a, b, c, d, e) {
		return {$: -1, a: a, b: b, c: c, d: d, e: e};
	});
var $elm$core$Dict$balance = F5(
	function (color, key, value, left, right) {
		if ((right.$ === -1) && (!right.a)) {
			var rK = right.b;
			var rV = right.c;
			var rLeft = right.d;
			var rRight = right.e;
			if ((left.$ === -1) && (!left.a)) {
				var lK = left.b;
				var lV = left.c;
				var lLeft = left.d;
				var lRight = left.e;
				return A5(
					$elm$core$Dict$RBNode_elm_builtin,
					0,
					key,
					value,
					A5($elm$core$Dict$RBNode_elm_builtin, 1, lK, lV, lLeft, lRight),
					A5($elm$core$Dict$RBNode_elm_builtin, 1, rK, rV, rLeft, rRight));
			} else {
				return A5(
					$elm$core$Dict$RBNode_elm_builtin,
					color,
					rK,
					rV,
					A5($elm$core$Dict$RBNode_elm_builtin, 0, key, value, left, rLeft),
					rRight);
			}
		} else {
			if ((((left.$ === -1) && (!left.a)) && (left.d.$ === -1)) && (!left.d.a)) {
				var lK = left.b;
				var lV = left.c;
				var _v3 = left.d;
				var llK = _v3.b;
				var llV = _v3.c;
				var llLeft = _v3.d;
				var llRight = _v3.e;
				var lRight = left.e;
				return A5(
					$elm$core$Dict$RBNode_elm_builtin,
					0,
					lK,
					lV,
					A5($elm$core$Dict$RBNode_elm_builtin, 1, llK, llV, llLeft, llRight),
					A5($elm$core$Dict$RBNode_elm_builtin, 1, key, value, lRight, right));
			} else {
				return A5($elm$core$Dict$RBNode_elm_builtin, color, key, value, left, right);
			}
		}
	});
var $elm$core$Dict$insertHelp = F3(
	function (key, value, dict) {
		if (dict.$ === -2) {
			return A5($elm$core$Dict$RBNode_elm_builtin, 0, key, value, $elm$core$Dict$RBEmpty_elm_builtin, $elm$core$Dict$RBEmpty_elm_builtin);
		} else {
			var nColor = dict.a;
			var nKey = dict.b;
			var nValue = dict.c;
			var nLeft = dict.d;
			var nRight = dict.e;
			var _v1 = A2($elm$core$Basics$compare, key, nKey);
			switch (_v1) {
				case 0:
					return A5(
						$elm$core$Dict$balance,
						nColor,
						nKey,
						nValue,
						A3($elm$core$Dict$insertHelp, key, value, nLeft),
						nRight);
				case 1:
					return A5($elm$core$Dict$RBNode_elm_builtin, nColor, nKey, value, nLeft, nRight);
				default:
					return A5(
						$elm$core$Dict$balance,
						nColor,
						nKey,
						nValue,
						nLeft,
						A3($elm$core$Dict$insertHelp, key, value, nRight));
			}
		}
	});
var $elm$core$Dict$insert = F3(
	function (key, value, dict) {
		var _v0 = A3($elm$core$Dict$insertHelp, key, value, dict);
		if ((_v0.$ === -1) && (!_v0.a)) {
			var k = _v0.b;
			var v = _v0.c;
			var l = _v0.d;
			var r = _v0.e;
			return A5($elm$core$Dict$RBNode_elm_builtin, 1, k, v, l, r);
		} else {
			var x = _v0;
			return x;
		}
	});
var $elm$core$Dict$fromList = function (assocs) {
	return A3(
		$elm$core$List$foldl,
		F2(
			function (_v0, dict) {
				var key = _v0.a;
				var value = _v0.b;
				return A3($elm$core$Dict$insert, key, value, dict);
			}),
		$elm$core$Dict$empty,
		assocs);
};
var $elm$json$Json$Decode$dict = function (decoder) {
	return A2(
		$elm$json$Json$Decode$map,
		$elm$core$Dict$fromList,
		$elm$json$Json$Decode$keyValuePairs(decoder));
};
var $author$project$Sim$Math$isNegativeZero = function (x) {
	return $author$project$Sim$Math$isZero(x) && ((1 / x) < 0);
};
var $author$project$Sim$Math$max = F2(
	function (a, b) {
		return ($elm$core$Basics$isNaN(a) || $elm$core$Basics$isNaN(b)) ? (0 / 0) : ((_Utils_cmp(b, a) < 0) ? a : ((_Utils_cmp(a, b) < 0) ? b : ($author$project$Sim$Math$isNegativeZero(a) ? b : a)));
	});
var $author$project$Sim$Math$min = F2(
	function (a, b) {
		return ($elm$core$Basics$isNaN(a) || $elm$core$Basics$isNaN(b)) ? (0 / 0) : ((_Utils_cmp(a, b) < 0) ? a : ((_Utils_cmp(b, a) < 0) ? b : ($author$project$Sim$Math$isNegativeZero(a) ? a : b)));
	});
var $author$project$Sim$Difficulty$limit = F2(
	function (range, value) {
		return ($elm$core$Basics$isNaN(value) || $elm$core$Basics$isInfinite(value)) ? range.N : A2(
			$author$project$Sim$Math$min,
			range.kJ,
			A2($author$project$Sim$Math$max, range.ae, value));
	});
var $author$project$Sim$Difficulty$slider = F2(
	function (range, stored) {
		return A2(
			$elm$core$Result$withDefault,
			range.N,
			A2(
				$elm$core$Result$map,
				$author$project$Sim$Difficulty$limit(range),
				A2(
					$elm$json$Json$Decode$decodeValue,
					A2($elm$json$Json$Decode$field, range.dE, $elm$json$Json$Decode$float),
					stored)));
	});
var $author$project$Sim$Difficulty$switch = F3(
	function (key, initial, stored) {
		return A2(
			$elm$core$Result$withDefault,
			initial,
			A2(
				$elm$json$Json$Decode$decodeValue,
				A2($elm$json$Json$Decode$field, key, $elm$json$Json$Decode$bool),
				stored));
	});
var $author$project$Sim$Difficulty$damageRange = {dE: 'damage', ka: 0.1, N: 0, kJ: 1, ae: -1};
var $author$project$Sim$Difficulty$pursuitRange = {dE: 'pursuit', ka: 0.1, N: 1, kJ: 2, ae: 0.4};
var $author$project$Sim$Difficulty$detectionRange = {dE: 'detection', ka: 0.1, N: 1, kJ: 1.8, ae: 0.4};
var $author$project$Sim$Difficulty$depthStealthRange = {dE: 'depthStealth', ka: 0.1, N: 1, kJ: 2, ae: 0};
var $author$project$Sim$Difficulty$pingDetectionRange = {dE: 'pingDetection', ka: 0.05, N: 0.9, kJ: 1, ae: 0};
var $author$project$Sim$Difficulty$decode = function (stored) {
	return {
		ke: A3($author$project$Sim$Difficulty$switch, 'drone', true, stored),
		hv: A2($author$project$Sim$Difficulty$slider, $author$project$Sim$Difficulty$damageRange, stored),
		h_: A2($author$project$Sim$Difficulty$slider, $author$project$Sim$Difficulty$pursuitRange, stored),
		iA: A2($author$project$Sim$Difficulty$slider, $author$project$Sim$Difficulty$detectionRange, stored),
		iO: A3($author$project$Sim$Difficulty$switch, 'satellite', true, stored),
		iV: A3($author$project$Sim$Difficulty$switch, 'airSupport', true, stored),
		dm: A3($author$project$Sim$Difficulty$switch, 'longPatrol', false, stored),
		i8: A3($author$project$Sim$Difficulty$switch, 'torpedoCam', true, stored),
		jc: A3($author$project$Sim$Difficulty$switch, 'enemyReplay', false, stored),
		jf: A3($author$project$Sim$Difficulty$switch, 'orbitCamera', true, stored),
		jk: A2($author$project$Sim$Difficulty$slider, $author$project$Sim$Difficulty$depthStealthRange, stored),
		jy: A3($author$project$Sim$Difficulty$switch, 'instantReplay', true, stored),
		jC: A2($author$project$Sim$Difficulty$slider, $author$project$Sim$Difficulty$pingDetectionRange, stored),
		jH: A3($author$project$Sim$Difficulty$switch, 'showSuspicion', true, stored),
		jR: A3($author$project$Sim$Difficulty$switch, 'omniscientChart', false, stored)
	};
};
var $author$project$Sim$Difficulty$encode = function (d) {
	return $elm$json$Json$Encode$object(
		_List_fromArray(
			[
				_Utils_Tuple2(
				'damage',
				$elm$json$Json$Encode$float(d.hv)),
				_Utils_Tuple2(
				'detection',
				$elm$json$Json$Encode$float(d.iA)),
				_Utils_Tuple2(
				'pingDetection',
				$elm$json$Json$Encode$float(d.jC)),
				_Utils_Tuple2(
				'showSuspicion',
				$elm$json$Json$Encode$bool(d.jH)),
				_Utils_Tuple2(
				'depthStealth',
				$elm$json$Json$Encode$float(d.jk)),
				_Utils_Tuple2(
				'pursuit',
				$elm$json$Json$Encode$float(d.h_)),
				_Utils_Tuple2(
				'airSupport',
				$elm$json$Json$Encode$bool(d.iV)),
				_Utils_Tuple2(
				'longPatrol',
				$elm$json$Json$Encode$bool(d.dm)),
				_Utils_Tuple2(
				'satellite',
				$elm$json$Json$Encode$bool(d.iO)),
				_Utils_Tuple2(
				'drone',
				$elm$json$Json$Encode$bool(d.ke)),
				_Utils_Tuple2(
				'omniscientChart',
				$elm$json$Json$Encode$bool(d.jR)),
				_Utils_Tuple2(
				'orbitCamera',
				$elm$json$Json$Encode$bool(d.jf)),
				_Utils_Tuple2(
				'instantReplay',
				$elm$json$Json$Encode$bool(d.jy)),
				_Utils_Tuple2(
				'enemyReplay',
				$elm$json$Json$Encode$bool(d.jc)),
				_Utils_Tuple2(
				'torpedoCam',
				$elm$json$Json$Encode$bool(d.i8))
			]));
};
var $author$project$TransferSave$savedDifficulty = function (value) {
	var canonical = A2(
		$elm$core$Result$withDefault,
		$elm$core$Dict$empty,
		A2(
			$elm$json$Json$Decode$decodeValue,
			$elm$json$Json$Decode$dict($elm$json$Json$Decode$value),
			$author$project$Sim$Difficulty$encode(
				$author$project$Sim$Difficulty$decode(value))));
	var valid = function (_v0) {
		var key = _v0.a;
		var given = _v0.b;
		var _v1 = A2($elm$core$Dict$get, key, canonical);
		if (!_v1.$) {
			var expected = _v1.a;
			var _v2 = A2($elm$json$Json$Decode$decodeValue, $elm$json$Json$Decode$float, expected);
			if (!_v2.$) {
				var number = _v2.a;
				return _Utils_eq(
					A2($elm$json$Json$Decode$decodeValue, $elm$json$Json$Decode$float, given),
					$elm$core$Result$Ok(number));
			} else {
				return _Utils_eq(
					A2($elm$json$Json$Decode$decodeValue, $elm$json$Json$Decode$bool, given),
					A2($elm$json$Json$Decode$decodeValue, $elm$json$Json$Decode$bool, expected));
			}
		} else {
			return true;
		}
	};
	return A2(
		$elm$core$Result$withDefault,
		false,
		A2(
			$elm$core$Result$map,
			$elm$core$List$all(valid),
			A2($elm$json$Json$Decode$decodeValue, $author$project$Sim$SaveCodec$object, value)));
};
var $author$project$TransferSave$captainPreference = 'quiet-depths-captain-v1';
var $author$project$TransferSave$storageEntry = F3(
	function (key, value, canonical) {
		if (!$author$project$TransferSave$ownsStorage(key)) {
			return $elm$core$Maybe$Just('Invalid storage key. No changes made.');
		} else {
			if (A2($elm$core$String$startsWith, $author$project$TransferSave$outcomePrefix, key)) {
				return A3(
					$author$project$TransferSave$invalid,
					'captain record',
					A2(
						$author$project$Sim$SaveCodec$checked,
						function (_v0) {
							return $author$project$TransferSave$outcomeKey(key);
						},
						$author$project$CaptainService$outcomeDecoder(canonical)),
					value);
			} else {
				if (_Utils_eq(key, $author$project$TransferSave$captainPreference)) {
					return A3(
						$author$project$TransferSave$invalid,
						'captain name',
						$author$project$TransferSave$oneOf(
							_List_fromArray(
								[canonical])),
						value);
				} else {
					if (_Utils_eq(key, $author$project$TransferSave$photoArchiveKey)) {
						return A3(
							$author$project$TransferSave$invalid,
							'photo archive',
							A2($author$project$Sim$SaveCodec$checked, $author$project$PhotoArchive$validLibrary, $elm$json$Json$Decode$value),
							value);
					} else {
						if (A2($elm$core$String$startsWith, $author$project$ServiceRecords$storagePrefix, key)) {
							return A3($author$project$TransferSave$invalid, 'service record', $author$project$ServiceRecords$decoder, value);
						} else {
							switch (key) {
								case 'quiet-depths-invert-rov-pitch':
									return A3($author$project$TransferSave$invalid, 'ROV settings', $elm$json$Json$Decode$bool, value);
								case 'quiet-depths-shortcuts-v1':
									return A3(
										$author$project$TransferSave$invalid,
										'shortcuts',
										A2($author$project$Sim$SaveCodec$checked, $author$project$Shortcuts$validSaved, $elm$json$Json$Decode$value),
										value);
								case 'quiet-depths-difficulty-v1':
									return A3(
										$author$project$TransferSave$invalid,
										'difficulty settings',
										A2($author$project$Sim$SaveCodec$checked, $author$project$TransferSave$savedDifficulty, $elm$json$Json$Decode$value),
										value);
								case 'quiet-depths-radio-history-v1':
									return A3(
										$author$project$TransferSave$invalid,
										'radio history',
										A2(
											$author$project$Sim$SaveCodec$checked,
											function (items) {
												return $elm$core$List$length(items) <= 2;
											},
											$elm$json$Json$Decode$list(
												A2(
													$author$project$Sim$SaveCodec$checked,
													function (n) {
														return (1 <= n) && (n <= 8);
													},
													$elm$json$Json$Decode$int))),
										value);
								default:
									return $elm$core$Maybe$Nothing;
							}
						}
					}
				}
			}
		}
	});
var $author$project$TransferSave$storage = A4(
	$elm$json$Json$Decode$map3,
	$author$project$TransferSave$storageEntry,
	A2($elm$json$Json$Decode$field, 'key', $elm$json$Json$Decode$string),
	A2($elm$json$Json$Decode$field, 'value', $elm$json$Json$Decode$value),
	A2($elm$json$Json$Decode$field, 'canonical', $elm$json$Json$Decode$string));
var $author$project$TransferSave$problem = F2(
	function (stage, value) {
		switch (stage) {
			case 'patrol':
				return A3(
					$author$project$TransferSave$failure,
					'Choose a supported Quiet Depths patrol JSON file (version 1).',
					$author$project$TransferSave$header('patrol'),
					value);
			case 'state':
				return A3(
					$author$project$TransferSave$failure,
					'Choose a supported Quiet Depths state JSON file (version 1).',
					$author$project$TransferSave$header('state'),
					value);
			case 'entry':
				return A3($author$project$TransferSave$invalid, 'patrol file', $author$project$TransferSave$patrol, value);
			case 'setup':
				return A3($author$project$TransferSave$invalid, 'mission setup', $author$project$TransferSave$setup, value);
			case 'backup':
				return A3($author$project$TransferSave$invalid, 'app backup', $author$project$TransferSave$backup, value);
			case 'slot':
				return A3($author$project$TransferSave$invalid, 'save slot', $author$project$TransferSave$slot, value);
			case 'storage':
				return A2(
					$elm$core$Result$withDefault,
					$elm$core$Maybe$Just('Invalid storage entry. No changes made.'),
					A2($elm$json$Json$Decode$decodeValue, $author$project$TransferSave$storage, value));
			default:
				return $elm$core$Maybe$Just('Unknown saved-file validation check.');
		}
	});
var $author$project$TransferPrompt$transferOrder = _Platform_outgoingPort('transferOrder', $elm$json$Json$Encode$string);
var $elm$json$Json$Encode$int = _Json_wrap;
var $author$project$TransferPrompt$transferChecked = _Platform_outgoingPort(
	'transferChecked',
	function ($) {
		return $elm$json$Json$Encode$object(
			_List_fromArray(
				[
					_Utils_Tuple2(
					'id',
					$elm$json$Json$Encode$int($.dE)),
					_Utils_Tuple2(
					'problem',
					function ($) {
						return A3($elm$core$Maybe$destruct, $elm$json$Json$Encode$null, $elm$json$Json$Encode$string, $);
					}($.hZ))
				]));
	});
var $author$project$TransferPrompt$transferLabeled = _Platform_outgoingPort(
	'transferLabeled',
	function ($) {
		return $elm$json$Json$Encode$object(
			_List_fromArray(
				[
					_Utils_Tuple2(
					'id',
					$elm$json$Json$Encode$int($.dE)),
					_Utils_Tuple2(
					'labels',
					function ($) {
						return A3(
							$elm$core$Maybe$destruct,
							$elm$json$Json$Encode$null,
							function ($) {
								return $elm$json$Json$Encode$object(
									_List_fromArray(
										[
											_Utils_Tuple2(
											'slot',
											function ($) {
												return A3($elm$core$Maybe$destruct, $elm$json$Json$Encode$null, $elm$json$Json$Encode$string, $);
											}($.g3)),
											_Utils_Tuple2(
											'patrol',
											$elm$json$Json$Encode$string($.hD)),
											_Utils_Tuple2(
											'mission',
											$elm$json$Json$Encode$string($.hT))
										]));
							},
							$);
					}($.hx))
				]));
	});
var $author$project$TransferPrompt$update = F2(
	function (msg, model) {
		switch (msg.$) {
			case 0:
				var r = msg.a;
				return _Utils_Tuple2(r, $elm$core$Platform$Cmd$none);
			case 1:
				var kind = msg.a;
				return _Utils_Tuple2(
					model,
					$author$project$TransferPrompt$transferOrder(kind));
			case 2:
				var request = msg.a;
				return _Utils_Tuple2(
					model,
					$author$project$TransferPrompt$transferChecked(
						{
							dE: request.dE,
							hZ: A2($author$project$TransferSave$problem, request.ho, request.aA)
						}));
			default:
				var request = msg.a;
				return _Utils_Tuple2(
					model,
					$author$project$TransferPrompt$transferLabeled(
						{
							dE: request.dE,
							hx: $author$project$TransferSave$labels(request.hc)
						}));
		}
	});
var $author$project$TransferPrompt$Inspect = function (a) {
	return {$: 2, a: a};
};
var $author$project$TransferPrompt$checkTransfer = _Platform_incomingPort(
	'checkTransfer',
	A2(
		$elm$json$Json$Decode$andThen,
		function (value) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (stage) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (id) {
							return $elm$json$Json$Decode$succeed(
								{dE: id, ho: stage, aA: value});
						},
						A2($elm$json$Json$Decode$field, 'id', $elm$json$Json$Decode$int));
				},
				A2($elm$json$Json$Decode$field, 'stage', $elm$json$Json$Decode$string));
		},
		A2($elm$json$Json$Decode$field, 'value', $elm$json$Json$Decode$value)));
var $elm$json$Json$Decode$null = _Json_decodeNull;
var $author$project$TransferPrompt$labelTransfer = _Platform_incomingPort(
	'labelTransfer',
	A2(
		$elm$json$Json$Decode$andThen,
		function (facts) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (id) {
					return $elm$json$Json$Decode$succeed(
						{dE: id, hc: facts});
				},
				A2($elm$json$Json$Decode$field, 'id', $elm$json$Json$Decode$int));
		},
		A2(
			$elm$json$Json$Decode$field,
			'facts',
			A2(
				$elm$json$Json$Decode$andThen,
				function (mission) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (captain) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (time) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (seed) {
											return $elm$json$Json$Decode$succeed(
												{dO: seed, bi: time, kF: captain, hT: mission});
										},
										A2($elm$json$Json$Decode$field, 'seed', $elm$json$Json$Decode$int));
								},
								A2(
									$elm$json$Json$Decode$field,
									'time',
									$elm$json$Json$Decode$oneOf(
										_List_fromArray(
											[
												$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
												A2($elm$json$Json$Decode$map, $elm$core$Maybe$Just, $elm$json$Json$Decode$float)
											]))));
						},
						A2($elm$json$Json$Decode$field, 'captain', $elm$json$Json$Decode$string));
				},
				A2($elm$json$Json$Decode$field, 'mission', $elm$json$Json$Decode$string)))));
var $author$project$TransferPrompt$transferReading = _Platform_incomingPort(
	'transferReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (question) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (notice) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (asking) {
							return $elm$json$Json$Decode$succeed(
								{ee: asking, cJ: notice, eW: question});
						},
						A2($elm$json$Json$Decode$field, 'asking', $elm$json$Json$Decode$bool));
				},
				A2($elm$json$Json$Decode$field, 'notice', $elm$json$Json$Decode$string));
		},
		A2($elm$json$Json$Decode$field, 'question', $elm$json$Json$Decode$string)));
var $author$project$TransferPrompt$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2(
				{ee: false, cJ: '', eW: ''},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$TransferPrompt$view,
		kC: $author$project$TransferPrompt$update,
		lf: function (_v1) {
			return $elm$core$Platform$Sub$batch(
				_List_fromArray(
					[
						$author$project$TransferPrompt$transferReading($author$project$TransferPrompt$Read),
						$author$project$TransferPrompt$checkTransfer($author$project$TransferPrompt$Inspect),
						$author$project$TransferPrompt$labelTransfer($author$project$TransferPrompt$Label)
					]));
		}
	});
var $author$project$TorpedoControl$Read = function (a) {
	return {$: 0, a: a};
};
var $elm$html$Html$b = _VirtualDom_node('b');
var $elm$html$Html$Attributes$for = $elm$html$Html$Attributes$stringProperty('htmlFor');
var $author$project$TorpedoControl$hint = function (target) {
	if (target.$ === 1) {
		return 'Select a contact to set firing bearing.';
	} else {
		var t = target.a;
		return (t.cp === 'friendly') ? 'Confirmed friendly. Hold fire.' : (((t.dy === 'friendly') && (!t.fx)) ? 'Probable friendly. Check identification.' : ((t.fx && (!t.c7)) ? 'Identified neutral. Hold fire.' : ('Firing bearing ' + (t.kE + '° true. Seeker may choose another target.'))));
	}
};
var $elm$virtual_dom$VirtualDom$node = function (tag) {
	return _VirtualDom_node(
		_VirtualDom_noScript(tag));
};
var $elm$html$Html$node = $elm$virtual_dom$VirtualDom$node;
var $author$project$TorpedoControl$Launch = {$: 2};
var $elm$html$Html$Attributes$max = $elm$html$Html$Attributes$stringProperty('max');
var $elm$html$Html$Attributes$min = $elm$html$Html$Attributes$stringProperty('min');
var $elm$html$Html$Attributes$step = function (n) {
	return A2($elm$html$Html$Attributes$stringProperty, 'step', n);
};
var $elm$html$Html$input = _VirtualDom_node('input');
var $author$project$TorpedoControl$SetRun = function (a) {
	return {$: 1, a: a};
};
var $author$project$TorpedoControl$runInput = F2(
	function (model, extra) {
		return A2(
			$elm$html$Html$input,
			_Utils_ap(
				_List_fromArray(
					[
						$elm$html$Html$Attributes$type_('range'),
						$elm$html$Html$Attributes$id('run-limit'),
						$elm$html$Html$Attributes$min('100'),
						$elm$html$Html$Attributes$step('20'),
						$elm$html$Html$Attributes$max(
						$elm$core$String$fromFloat(model.aE)),
						A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Maximum distance for the next torpedo'),
						A2(
						$elm$html$Html$Events$on,
						'input',
						A2(
							$elm$json$Json$Decode$map,
							$author$project$TorpedoControl$SetRun,
							A2(
								$elm$json$Json$Decode$at,
								_List_fromArray(
									['target', 'valueAsNumber']),
								$elm$json$Json$Decode$float)))
					]),
				extra),
			_List_Nil);
	});
var $author$project$TorpedoControl$Ready = {$: 2};
var $author$project$TorpedoControl$tubeText = function (state) {
	switch (state.$) {
		case 0:
			return 'Offline';
		case 1:
			return 'Empty';
		case 2:
			return 'Ready';
		default:
			var remaining = state.a;
			return 'Reload ' + ($elm$core$String$fromInt(
				$elm$core$Basics$ceiling(remaining)) + ' s');
	}
};
var $author$project$TorpedoControl$Empty = {$: 1};
var $author$project$TorpedoControl$Offline = {$: 0};
var $author$project$TorpedoControl$Reloading = function (a) {
	return {$: 3, a: a};
};
var $author$project$TorpedoControl$tubeState = function (tube) {
	if (tube.hU) {
		return $author$project$TorpedoControl$Offline;
	} else {
		var _v0 = tube.iL;
		if (_v0.$ === 1) {
			return $author$project$TorpedoControl$Empty;
		} else {
			var remaining = _v0.a;
			return (!remaining) ? $author$project$TorpedoControl$Ready : $author$project$TorpedoControl$Reloading(remaining);
		}
	}
};
var $author$project$TorpedoControl$tubeView = function (tube) {
	var state = $author$project$TorpedoControl$tubeState(tube);
	return A2(
		$elm$html$Html$span,
		_List_Nil,
		_List_fromArray(
			[
				$elm$html$Html$text(tube.cn + ' '),
				A2(
				$elm$html$Html$b,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('tube-' + tube.ar),
						$elm$html$Html$Attributes$classList(
						_List_fromArray(
							[
								_Utils_Tuple2(
								'ready',
								_Utils_eq(state, $author$project$TorpedoControl$Ready))
							]))
					]),
				_List_fromArray(
					[
						$elm$html$Html$text(
						$author$project$TorpedoControl$tubeText(state))
					]))
			]));
};
var $author$project$TorpedoControl$instructions = A2(
	$elm$html$Html$p,
	_List_fromArray(
		[
			$elm$html$Html$Attributes$class('weapon-instructions')
		]),
	_List_fromArray(
		[
			$elm$html$Html$text('Choose a contact above. Rise to 100 m or less, then LAUNCH. After four seconds the torpedo follows its own sonar; it can acquire another ship.')
		]));
var $author$project$TorpedoControl$view = function (model) {
	var _v0 = model.O;
	if (_v0.$ === 1) {
		return A2(
			$elm$html$Html$div,
			_List_fromArray(
				[
					$elm$html$Html$Attributes$class('torpedo-control')
				]),
			_List_fromArray(
				[
					A2(
					$elm$html$Html$div,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$class('section-heading')
						]),
					_List_fromArray(
						[
							$elm$html$Html$text('TORPEDO CONTROL '),
							A2(
							$elm$html$Html$span,
							_List_fromArray(
								[
									$elm$html$Html$Attributes$id('torp-count')
								]),
							_List_Nil)
						])),
					A2(
					$elm$html$Html$div,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$class('tubes'),
							A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Bow tubes'),
							A2($elm$html$Html$Attributes$attribute, 'role', 'group')
						]),
					_List_fromArray(
						[
							A2(
							$elm$html$Html$span,
							_List_Nil,
							_List_fromArray(
								[
									$elm$html$Html$text('Port '),
									A2(
									$elm$html$Html$b,
									_List_fromArray(
										[
											$elm$html$Html$Attributes$id('tube-port')
										]),
									_List_Nil)
								])),
							A2(
							$elm$html$Html$span,
							_List_Nil,
							_List_fromArray(
								[
									$elm$html$Html$text('Starboard '),
									A2(
									$elm$html$Html$b,
									_List_fromArray(
										[
											$elm$html$Html$Attributes$id('tube-starboard')
										]),
									_List_Nil)
								]))
						])),
					A2(
					$elm$html$Html$label,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$class('run-limit'),
							$elm$html$Html$Attributes$for('run-limit')
						]),
					_List_fromArray(
						[
							$elm$html$Html$text('Maximum run '),
							A3(
							$elm$html$Html$node,
							'output',
							_List_fromArray(
								[
									$elm$html$Html$Attributes$id('run-readout'),
									A2($elm$html$Html$Attributes$attribute, 'for', 'run-limit')
								]),
							_List_Nil),
							A2($author$project$TorpedoControl$runInput, model, _List_Nil)
						])),
					A2(
					$elm$html$Html$button,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('fire'),
							$elm$html$Html$Attributes$disabled(true),
							$elm$html$Html$Events$onClick($author$project$TorpedoControl$Launch)
						]),
					_List_fromArray(
						[
							$elm$html$Html$text('LAUNCH TORPEDO ')
						])),
					A2(
					$elm$html$Html$p,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('weapon-hint')
						]),
					_List_fromArray(
						[
							$elm$html$Html$text('1. Select a contact below sonar. 2. Rise above 100 m. 3. Launch. The torpedo steers with its own sonar after arming.')
						])),
					$author$project$TorpedoControl$instructions,
					A2(
					$elm$html$Html$div,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('torpedo-status'),
							$elm$html$Html$Attributes$class('torpedo-status')
						]),
					_List_Nil)
				]));
	} else {
		var r = _v0.a;
		return A2(
			$elm$html$Html$div,
			_List_fromArray(
				[
					$elm$html$Html$Attributes$class('torpedo-control')
				]),
			_List_fromArray(
				[
					A2(
					$elm$html$Html$div,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$class('section-heading')
						]),
					_List_fromArray(
						[
							$elm$html$Html$text('TORPEDO CONTROL '),
							A2(
							$elm$html$Html$span,
							_List_fromArray(
								[
									$elm$html$Html$Attributes$id('torp-count')
								]),
							_List_fromArray(
								[
									$elm$html$Html$text(r.bq)
								]))
						])),
					A2(
					$elm$html$Html$div,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$class('tubes'),
							A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Bow tubes'),
							A2($elm$html$Html$Attributes$attribute, 'role', 'group')
						]),
					A2($elm$core$List$map, $author$project$TorpedoControl$tubeView, r.ec)),
					A2(
					$elm$html$Html$label,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$class('run-limit'),
							$elm$html$Html$Attributes$for('run-limit')
						]),
					_List_fromArray(
						[
							$elm$html$Html$text('Maximum run '),
							A3(
							$elm$html$Html$node,
							'output',
							_List_fromArray(
								[
									$elm$html$Html$Attributes$id('run-readout'),
									A2($elm$html$Html$Attributes$attribute, 'for', 'run-limit')
								]),
							_List_fromArray(
								[
									$elm$html$Html$text(r.eG)
								])),
							A2(
							$author$project$TorpedoControl$runInput,
							model,
							_List_fromArray(
								[
									$elm$html$Html$Attributes$value(
									$elm$core$String$fromFloat(r.T)),
									$elm$html$Html$Attributes$disabled(!r.bY)
								]))
						])),
					A2(
					$elm$html$Html$button,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('fire'),
							$elm$html$Html$Attributes$disabled(!r.b$),
							$elm$html$Html$Events$onClick($author$project$TorpedoControl$Launch)
						]),
					_List_fromArray(
						[
							$elm$html$Html$text('LAUNCH TORPEDO ')
						])),
					A2(
					$elm$html$Html$p,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('weapon-hint')
						]),
					_List_fromArray(
						[
							$elm$html$Html$text(
							$author$project$TorpedoControl$hint(r.kB))
						])),
					$author$project$TorpedoControl$instructions,
					A2(
					$elm$html$Html$div,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('torpedo-status'),
							$elm$html$Html$Attributes$class('torpedo-status')
						]),
					_List_fromArray(
						[
							$elm$html$Html$text(r.eH)
						]))
				]));
	}
};
var $author$project$TorpedoControl$Tube = F4(
	function (key, name, offline, remaining) {
		return {ar: key, cn: name, hU: offline, iL: remaining};
	});
var $author$project$TorpedoControl$Target = F5(
	function (side, probableSide, identified, military, bearing) {
		return {cp: side, kE: bearing, c7: military, fx: identified, dy: probableSide};
	});
var $elm$core$Basics$composeR = F3(
	function (f, g, x) {
		return g(
			f(x));
	});
var $author$project$UiText$pad = function (width) {
	return A2(
		$elm$core$Basics$composeR,
		$elm$core$String$fromInt,
		A2($elm$core$String$padLeft, width, '0'));
};
var $elm$core$Basics$modBy = _Basics_modBy;
var $elm$core$Basics$round = _Basics_round;
var $author$project$UiText$wrapHeading = function (degrees) {
	return A2(
		$author$project$Sim$Math$remainder,
		A2($author$project$Sim$Math$remainder, degrees, 360) + 360,
		360);
};
var $author$project$UiText$compass = function (degrees) {
	return A2(
		$author$project$UiText$pad,
		3,
		A2(
			$elm$core$Basics$modBy,
			360,
			$elm$core$Basics$round(
				$author$project$UiText$wrapHeading(degrees))));
};
var $elm$core$Basics$abs = function (n) {
	return (n < 0) ? (-n) : n;
};
var $elm$core$String$right = F2(
	function (n, string) {
		return (n < 1) ? '' : A3(
			$elm$core$String$slice,
			-n,
			$elm$core$String$length(string),
			string);
	});
var $elm$core$String$dropRight = F2(
	function (n, string) {
		return (n < 1) ? string : A3($elm$core$String$slice, 0, -n, string);
	});
var $author$project$Sim$Text$split = function (a) {
	var c = 134217729 * a;
	var high = c - (c - a);
	return _Utils_Tuple2(high, a - high);
};
var $author$project$Sim$Text$twoProduct = F2(
	function (a, scale) {
		var _v0 = $author$project$Sim$Text$split(a);
		var ah = _v0.a;
		var al = _v0.b;
		var p = a * scale;
		return _Utils_Tuple2(p, ((ah * scale) - p) + (al * scale));
	});
var $author$project$Sim$Text$toFixed = F2(
	function (digits, x) {
		if ($elm$core$Basics$isNaN(x)) {
			return 'NaN';
		} else {
			if ($elm$core$Basics$abs(x) >= 1.0e21) {
				return $elm$core$String$fromFloat(x);
			} else {
				if (x < 0) {
					return '-' + A2($author$project$Sim$Text$toFixed, digits, -x);
				} else {
					var whole = $elm$core$Basics$floor(x);
					var scale = function () {
						switch (digits) {
							case 1:
								return 10;
							case 2:
								return 100;
							case 3:
								return 1000;
							case 4:
								return 10000;
							default:
								return 1;
						}
					}();
					var _v0 = A2($author$project$Sim$Text$twoProduct, x - whole, scale);
					var p = _v0.a;
					var err = _v0.b;
					var below = $elm$core$Basics$floor(p);
					var up = _Utils_cmp(-err, (p - below) - 0.5) < 1;
					var n = ((whole * scale) + below) + (up ? 1 : 0);
					var text = A3(
						$elm$core$String$padLeft,
						digits + 1,
						'0',
						$elm$core$String$fromFloat(n));
					return (digits <= 0) ? text : (A2($elm$core$String$dropRight, digits, text) + ('.' + A2($elm$core$String$right, digits, text)));
				}
			}
		}
	});
var $author$project$TorpedoControl$runningLabel = F3(
	function (armingTime, index, shot) {
		var phase = (_Utils_cmp(shot.gI, armingTime) < 0) ? 'ARMING' : (shot.hy ? 'SONAR TRACK' : 'SEARCHING');
		return 'TORP ' + ($elm$core$String$fromInt(index + 1) + (' · ' + (phase + (' · ' + ($author$project$UiText$compass(shot.kI) + '°')))));
	});
var $author$project$TorpedoControl$describe = function (r) {
	return {
		bq: $elm$core$String$fromFloat(r.bq) + ' ABOARD',
		ec: _List_fromArray(
			[
				A4($author$project$TorpedoControl$Tube, 'port', 'Port', r.f0, r.jD),
				A4($author$project$TorpedoControl$Tube, 'starboard', 'Starboard', r.f0, r.jZ)
			]),
		kB: A2(
			$elm$core$Maybe$map,
			function (t) {
				return A5(
					$author$project$TorpedoControl$Target,
					t.cp,
					t.dy,
					t.fx,
					t.c7,
					$author$project$UiText$compass(t.kE));
			},
			r.kB),
		hO: r.hO,
		eG: A2($author$project$Sim$Text$toFixed, 2, r.T / 1000) + ' km',
		eH: A2(
			$elm$core$String$join,
			' / ',
			A2(
				$elm$core$List$indexedMap,
				$author$project$TorpedoControl$runningLabel(r.iX),
				A2(
					$elm$core$List$filter,
					function (shot) {
						return shot.kj === 'player';
					},
					r.cy))),
		bY: r.bY,
		T: r.T,
		b$: r.b$
	};
};
var $author$project$TorpedoControl$torpedoOrder = _Platform_outgoingPort(
	'torpedoOrder',
	function ($) {
		return $elm$json$Json$Encode$object(
			_List_fromArray(
				[
					_Utils_Tuple2(
					'seq',
					$elm$json$Json$Encode$int($.p)),
					_Utils_Tuple2(
					'kind',
					$elm$json$Json$Encode$string($.dL)),
					_Utils_Tuple2(
					'value',
					$elm$json$Json$Encode$float($.aA))
				]));
	});
var $author$project$TorpedoControl$update = F2(
	function (msg, model) {
		switch (msg.$) {
			case 0:
				var raw = msg.a;
				var reading = $author$project$TorpedoControl$describe(raw);
				var _v1 = model.bH;
				if (!_v1.$) {
					var run = _v1.a;
					return (_Utils_cmp(reading.hO, model.p) > -1) ? _Utils_Tuple2(
						_Utils_update(
							model,
							{
								bH: $elm$core$Maybe$Nothing,
								O: $elm$core$Maybe$Just(reading)
							}),
						$elm$core$Platform$Cmd$none) : _Utils_Tuple2(
						_Utils_update(
							model,
							{
								O: $elm$core$Maybe$Just(
									_Utils_update(
										reading,
										{T: run}))
							}),
						$elm$core$Platform$Cmd$none);
				} else {
					return _Utils_Tuple2(
						_Utils_update(
							model,
							{
								O: $elm$core$Maybe$Just(reading)
							}),
						$elm$core$Platform$Cmd$none);
				}
			case 1:
				var run = msg.a;
				return _Utils_Tuple2(
					_Utils_update(
						model,
						{
							p: model.p + 1,
							bH: $elm$core$Maybe$Just(run),
							O: A2(
								$elm$core$Maybe$map,
								function (r) {
									return _Utils_update(
										r,
										{T: run});
								},
								model.O)
						}),
					$author$project$TorpedoControl$torpedoOrder(
						{p: model.p + 1, dL: 'run', aA: run}));
			default:
				return _Utils_Tuple2(
					model,
					$author$project$TorpedoControl$torpedoOrder(
						{p: model.p, dL: 'fire', aA: 0}));
		}
	});
var $author$project$TorpedoControl$torpedoReading = _Platform_incomingPort(
	'torpedoReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (starboardRemaining) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (portRemaining) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (tubesOffline) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (fireEnabled) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (runSetting) {
											return A2(
												$elm$json$Json$Decode$andThen,
												function (runEnabled) {
													return A2(
														$elm$json$Json$Decode$andThen,
														function (armingTime) {
															return A2(
																$elm$json$Json$Decode$andThen,
																function (handled) {
																	return A2(
																		$elm$json$Json$Decode$andThen,
																		function (target) {
																			return A2(
																				$elm$json$Json$Decode$andThen,
																				function (torps) {
																					return A2(
																						$elm$json$Json$Decode$andThen,
																						function (shots) {
																							return $elm$json$Json$Decode$succeed(
																								{cy: shots, bq: torps, kB: target, hO: handled, iX: armingTime, bY: runEnabled, T: runSetting, b$: fireEnabled, f0: tubesOffline, jD: portRemaining, jZ: starboardRemaining});
																						},
																						A2(
																							$elm$json$Json$Decode$field,
																							'shots',
																							$elm$json$Json$Decode$list(
																								A2(
																									$elm$json$Json$Decode$andThen,
																									function (heading) {
																										return A2(
																											$elm$json$Json$Decode$andThen,
																											function (locked) {
																												return A2(
																													$elm$json$Json$Decode$andThen,
																													function (owner) {
																														return A2(
																															$elm$json$Json$Decode$andThen,
																															function (age) {
																																return $elm$json$Json$Decode$succeed(
																																	{gI: age, kj: owner, hy: locked, kI: heading});
																															},
																															A2($elm$json$Json$Decode$field, 'age', $elm$json$Json$Decode$float));
																													},
																													A2($elm$json$Json$Decode$field, 'owner', $elm$json$Json$Decode$string));
																											},
																											A2($elm$json$Json$Decode$field, 'locked', $elm$json$Json$Decode$bool));
																									},
																									A2($elm$json$Json$Decode$field, 'heading', $elm$json$Json$Decode$float)))));
																				},
																				A2($elm$json$Json$Decode$field, 'torps', $elm$json$Json$Decode$float));
																		},
																		A2(
																			$elm$json$Json$Decode$field,
																			'target',
																			$elm$json$Json$Decode$oneOf(
																				_List_fromArray(
																					[
																						$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
																						A2(
																						$elm$json$Json$Decode$map,
																						$elm$core$Maybe$Just,
																						A2(
																							$elm$json$Json$Decode$andThen,
																							function (probableSide) {
																								return A2(
																									$elm$json$Json$Decode$andThen,
																									function (identified) {
																										return A2(
																											$elm$json$Json$Decode$andThen,
																											function (military) {
																												return A2(
																													$elm$json$Json$Decode$andThen,
																													function (bearing) {
																														return A2(
																															$elm$json$Json$Decode$andThen,
																															function (side) {
																																return $elm$json$Json$Decode$succeed(
																																	{cp: side, kE: bearing, c7: military, fx: identified, dy: probableSide});
																															},
																															A2($elm$json$Json$Decode$field, 'side', $elm$json$Json$Decode$string));
																													},
																													A2($elm$json$Json$Decode$field, 'bearing', $elm$json$Json$Decode$float));
																											},
																											A2($elm$json$Json$Decode$field, 'military', $elm$json$Json$Decode$bool));
																									},
																									A2($elm$json$Json$Decode$field, 'identified', $elm$json$Json$Decode$bool));
																							},
																							A2($elm$json$Json$Decode$field, 'probableSide', $elm$json$Json$Decode$string)))
																					]))));
																},
																A2($elm$json$Json$Decode$field, 'handled', $elm$json$Json$Decode$int));
														},
														A2($elm$json$Json$Decode$field, 'armingTime', $elm$json$Json$Decode$float));
												},
												A2($elm$json$Json$Decode$field, 'runEnabled', $elm$json$Json$Decode$bool));
										},
										A2($elm$json$Json$Decode$field, 'runSetting', $elm$json$Json$Decode$float));
								},
								A2($elm$json$Json$Decode$field, 'fireEnabled', $elm$json$Json$Decode$bool));
						},
						A2($elm$json$Json$Decode$field, 'tubesOffline', $elm$json$Json$Decode$bool));
				},
				A2(
					$elm$json$Json$Decode$field,
					'portRemaining',
					$elm$json$Json$Decode$oneOf(
						_List_fromArray(
							[
								$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
								A2($elm$json$Json$Decode$map, $elm$core$Maybe$Just, $elm$json$Json$Decode$float)
							]))));
		},
		A2(
			$elm$json$Json$Decode$field,
			'starboardRemaining',
			$elm$json$Json$Decode$oneOf(
				_List_fromArray(
					[
						$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
						A2($elm$json$Json$Decode$map, $elm$core$Maybe$Just, $elm$json$Json$Decode$float)
					])))));
var $author$project$TorpedoControl$main = $elm$browser$Browser$element(
	{
		j8: function (flags) {
			return _Utils_Tuple2(
				{p: 0, aE: flags.aE, bH: $elm$core$Maybe$Nothing, O: $elm$core$Maybe$Nothing},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$TorpedoControl$view,
		kC: $author$project$TorpedoControl$update,
		lf: function (_v0) {
			return $author$project$TorpedoControl$torpedoReading($author$project$TorpedoControl$Read);
		}
	});
var $author$project$PeriscopeTools$Read = function (a) {
	return {$: 0, a: a};
};
var $elm$html$Html$kbd = _VirtualDom_node('kbd');
var $author$project$PeriscopeTools$Give = function (a) {
	return {$: 1, a: a};
};
var $author$project$PeriscopeTools$Align = function (a) {
	return {$: 3, a: a};
};
var $author$project$UiStation$Scope = 0;
var $author$project$UiStation$Gun = 5;
var $author$project$UiStation$Rov = 3;
var $author$project$UiStation$Chart = 2;
var $author$project$UiStation$Sonar = 1;
var $author$project$UiStation$Tower = 4;
var $author$project$UiStation$Photos = 6;
var $author$project$UiStation$all = _List_fromArray(
	[0, 1, 2, 3, 4, 5, 6]);
var $author$project$UiStation$key = function (station) {
	switch (station) {
		case 0:
			return 'scope';
		case 1:
			return 'sonar';
		case 2:
			return 'chart';
		case 3:
			return 'drone';
		case 4:
			return 'tower';
		case 5:
			return 'gun';
		default:
			return 'photos';
	}
};
var $author$project$UiStation$fromKey = function (name) {
	return $elm$core$List$head(
		A2(
			$elm$core$List$filter,
			function (station) {
				return _Utils_eq(
					$author$project$UiStation$key(station),
					name);
			},
			$author$project$UiStation$all));
};
var $author$project$PeriscopeTools$atScope = function (reading) {
	return _Utils_eq(
		$author$project$UiStation$fromKey(reading.kb),
		$elm$core$Maybe$Just(0));
};
var $author$project$PeriscopeTools$ariaBool = function (b) {
	return b ? 'true' : 'false';
};
var $author$project$PeriscopeTools$zoomDisplay = function (reading) {
	var station = $author$project$UiStation$fromKey(reading.kb);
	var atTower = _Utils_eq(
		station,
		$elm$core$Maybe$Just(4));
	var z = reading.g7;
	var precision = (z.bw < 2) ? 1 : 0;
	var magnification = _Utils_eq(
		station,
		$elm$core$Maybe$Just(0)) ? (6 * z.bw) : z.bw;
	return {
		ax: _Utils_eq(
			station,
			$elm$core$Maybe$Just(0)) || (atTower || _Utils_eq(
			station,
			$elm$core$Maybe$Just(5))),
		eC: A2($author$project$Sim$Text$toFixed, precision, magnification) + '×',
		aV: z.aV,
		fn: atTower && reading.ed,
		a_: z.a_
	};
};
var $author$project$PeriscopeTools$ToggleAlignment = {$: 2};
var $author$project$PeriscopeTools$view = function (_v0) {
	var reading = _v0.O;
	var group = _v0.d1;
	var open = _v0.au;
	if (group.$ === 1) {
		var name = group.a;
		return A2(
			$elm$html$Html$div,
			_List_fromArray(
				[
					$elm$html$Html$Attributes$class('periscope-tools-error')
				]),
			_List_fromArray(
				[
					$elm$html$Html$text('No periscope group is named ' + name)
				]));
	} else {
		switch (group.a) {
			case 0:
				return A2(
					$elm$html$Html$div,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('scope-alignment'),
							$elm$html$Html$Attributes$class('scope-alignment'),
							$elm$html$Html$Attributes$classList(
							_List_fromArray(
								[
									_Utils_Tuple2(
									'hidden',
									!$author$project$PeriscopeTools$atScope(reading)),
									_Utils_Tuple2('open', open)
								]))
						]),
					_List_fromArray(
						[
							A2(
							$elm$html$Html$button,
							_List_fromArray(
								[
									$elm$html$Html$Attributes$id('scope-align-toggle'),
									A2(
									$elm$html$Html$Attributes$attribute,
									'aria-expanded',
									$author$project$PeriscopeTools$ariaBool(open)),
									A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Periscope alignment options'),
									$elm$html$Html$Events$onClick($author$project$PeriscopeTools$ToggleAlignment)
								]),
							_List_fromArray(
								[
									$elm$html$Html$text('ALIGN')
								])),
							A2(
							$elm$html$Html$button,
							_List_fromArray(
								[
									$elm$html$Html$Attributes$id('center-scope'),
									$elm$html$Html$Attributes$disabled(!reading.dv),
									$elm$html$Html$Events$onClick(
									$author$project$PeriscopeTools$Align('center'))
								]),
							_List_fromArray(
								[
									$elm$html$Html$text('CENTER ON BOW')
								])),
							A2(
							$elm$html$Html$button,
							_List_fromArray(
								[
									$elm$html$Html$Attributes$id('steer-scope'),
									$elm$html$Html$Attributes$disabled(!reading.dv),
									$elm$html$Html$Events$onClick(
									$author$project$PeriscopeTools$Align('steer'))
								]),
							_List_fromArray(
								[
									$elm$html$Html$text('TURN SUB TO VIEW')
								]))
						]));
			case 1:
				var m = reading.dM;
				return A2(
					$elm$html$Html$div,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$class('scope-tools'),
							$elm$html$Html$Attributes$id('scope-tools'),
							$elm$html$Html$Attributes$classList(
							_List_fromArray(
								[
									_Utils_Tuple2(
									'hidden',
									!$author$project$PeriscopeTools$atScope(reading))
								]))
						]),
					_List_fromArray(
						[
							A2(
							$elm$html$Html$button,
							_List_fromArray(
								[
									$elm$html$Html$Attributes$id('scope-toggle'),
									$elm$html$Html$Attributes$class('glass-button'),
									A2(
									$elm$html$Html$Attributes$attribute,
									'data-short',
									m.cL ? 'Lower' : 'Raise'),
									$elm$html$Html$Attributes$disabled(!m.cU),
									$elm$html$Html$Events$onClick(
									$author$project$PeriscopeTools$Give('mast'))
								]),
							_List_fromArray(
								[
									$elm$html$Html$text(
									m.cL ? 'LOWER SCOPE ' : 'RAISE SCOPE '),
									A2(
									$elm$html$Html$kbd,
									_List_Nil,
									_List_fromArray(
										[
											$elm$html$Html$text(m.ar)
										]))
								])),
							A2(
							$elm$html$Html$button,
							_List_fromArray(
								[
									$elm$html$Html$Attributes$id('photo'),
									$elm$html$Html$Attributes$class('glass-button primary-glass'),
									$elm$html$Html$Attributes$disabled(!m.a3),
									$elm$html$Html$Events$onClick(
									$author$project$PeriscopeTools$Give('photo'))
								]),
							_List_fromArray(
								[
									$elm$html$Html$text('TAKE PHOTOGRAPH '),
									A2(
									$elm$html$Html$kbd,
									_List_Nil,
									_List_fromArray(
										[
											$elm$html$Html$text(m.aR)
										]))
								]))
						]));
			default:
				var z = $author$project$PeriscopeTools$zoomDisplay(reading);
				return A2(
					$elm$html$Html$div,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('zoom-tools'),
							$elm$html$Html$Attributes$class('zoom-tools'),
							$elm$html$Html$Attributes$classList(
							_List_fromArray(
								[
									_Utils_Tuple2('hidden', !z.ax),
									_Utils_Tuple2('binoculars', z.fn)
								]))
						]),
					_List_fromArray(
						[
							A2(
							$elm$html$Html$button,
							_List_fromArray(
								[
									$elm$html$Html$Attributes$id('zoom-out'),
									A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Reduce optical magnification'),
									$elm$html$Html$Attributes$disabled(!z.a_),
									$elm$html$Html$Events$onClick(
									$author$project$PeriscopeTools$Give('zoomOut'))
								]),
							_List_fromArray(
								[
									$elm$html$Html$text('−')
								])),
							A2(
							$elm$html$Html$button,
							_List_fromArray(
								[
									$elm$html$Html$Attributes$id('zoom-readout'),
									A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Optical magnification: press for the lowest'),
									$elm$html$Html$Events$onClick(
									$author$project$PeriscopeTools$Give('zoomReset'))
								]),
							_List_fromArray(
								[
									$elm$html$Html$text(z.eC)
								])),
							A2(
							$elm$html$Html$button,
							_List_fromArray(
								[
									$elm$html$Html$Attributes$id('zoom-in'),
									A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Increase optical magnification'),
									$elm$html$Html$Attributes$disabled(!z.aV),
									$elm$html$Html$Events$onClick(
									$author$project$PeriscopeTools$Give('zoomIn'))
								]),
							_List_fromArray(
								[
									$elm$html$Html$text('+')
								]))
						]));
		}
	}
};
var $author$project$PeriscopeTools$periscopeOrder = _Platform_outgoingPort('periscopeOrder', $elm$json$Json$Encode$string);
var $author$project$PeriscopeTools$update = F2(
	function (msg, model) {
		switch (msg.$) {
			case 0:
				var r = msg.a;
				return _Utils_Tuple2(
					_Utils_update(
						model,
						{O: r}),
					$elm$core$Platform$Cmd$none);
			case 1:
				var kind = msg.a;
				return _Utils_Tuple2(
					model,
					$author$project$PeriscopeTools$periscopeOrder(kind));
			case 2:
				return _Utils_Tuple2(
					_Utils_update(
						model,
						{au: !model.au}),
					$elm$core$Platform$Cmd$none);
			default:
				var kind = msg.a;
				return _Utils_Tuple2(
					_Utils_update(
						model,
						{au: false}),
					$author$project$PeriscopeTools$periscopeOrder(kind));
		}
	});
var $author$project$PeriscopeTools$Alignment = 0;
var $author$project$PeriscopeTools$MastGroup = 1;
var $author$project$PeriscopeTools$ZoomGroup = 2;
var $author$project$PeriscopeTools$groupNamed = function (name) {
	switch (name) {
		case 'alignment':
			return $elm$core$Result$Ok(0);
		case 'mast':
			return $elm$core$Result$Ok(1);
		case 'zoom':
			return $elm$core$Result$Ok(2);
		default:
			return $elm$core$Result$Err(name);
	}
};
var $author$project$PeriscopeTools$periscopeReading = _Platform_incomingPort(
	'periscopeReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (alignEnabled) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (active) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (zoom) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (view) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (mast) {
											return $elm$json$Json$Decode$succeed(
												{dM: mast, kb: view, g7: zoom, ed: active, dv: alignEnabled});
										},
										A2(
											$elm$json$Json$Decode$field,
											'mast',
											A2(
												$elm$json$Json$Decode$andThen,
												function (photoEnabled) {
													return A2(
														$elm$json$Json$Decode$andThen,
														function (photoKey) {
															return A2(
																$elm$json$Json$Decode$andThen,
																function (enabled) {
																	return A2(
																		$elm$json$Json$Decode$andThen,
																		function (raised) {
																			return A2(
																				$elm$json$Json$Decode$andThen,
																				function (key) {
																					return $elm$json$Json$Decode$succeed(
																						{ar: key, cL: raised, cU: enabled, aR: photoKey, a3: photoEnabled});
																				},
																				A2($elm$json$Json$Decode$field, 'key', $elm$json$Json$Decode$string));
																		},
																		A2($elm$json$Json$Decode$field, 'raised', $elm$json$Json$Decode$bool));
																},
																A2($elm$json$Json$Decode$field, 'enabled', $elm$json$Json$Decode$bool));
														},
														A2($elm$json$Json$Decode$field, 'photoKey', $elm$json$Json$Decode$string));
												},
												A2($elm$json$Json$Decode$field, 'photoEnabled', $elm$json$Json$Decode$bool))));
								},
								A2($elm$json$Json$Decode$field, 'view', $elm$json$Json$Decode$string));
						},
						A2(
							$elm$json$Json$Decode$field,
							'zoom',
							A2(
								$elm$json$Json$Decode$andThen,
								function (outEnabled) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (inEnabled) {
											return A2(
												$elm$json$Json$Decode$andThen,
												function (factor) {
													return $elm$json$Json$Decode$succeed(
														{bw: factor, aV: inEnabled, a_: outEnabled});
												},
												A2($elm$json$Json$Decode$field, 'factor', $elm$json$Json$Decode$float));
										},
										A2($elm$json$Json$Decode$field, 'inEnabled', $elm$json$Json$Decode$bool));
								},
								A2($elm$json$Json$Decode$field, 'outEnabled', $elm$json$Json$Decode$bool))));
				},
				A2($elm$json$Json$Decode$field, 'active', $elm$json$Json$Decode$bool));
		},
		A2($elm$json$Json$Decode$field, 'alignEnabled', $elm$json$Json$Decode$bool)));
var $author$project$PeriscopeTools$main = $elm$browser$Browser$element(
	{
		j8: function (name) {
			return _Utils_Tuple2(
				{
					au: false,
					d1: $author$project$PeriscopeTools$groupNamed(name),
					O: {
						dM: {ar: 'P', cL: false, cU: false, aR: 'F', a3: false},
						kb: '',
						g7: {bw: 1, aV: false, a_: false},
						ed: false,
						dv: false
					}
				},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$PeriscopeTools$view,
		kC: $author$project$PeriscopeTools$update,
		lf: function (_v0) {
			return $author$project$PeriscopeTools$periscopeReading($author$project$PeriscopeTools$Read);
		}
	});
var $author$project$HelmPropulsion$Read = function (a) {
	return {$: 0, a: a};
};
var $elm$html$Html$i = _VirtualDom_node('i');
var $author$project$HelmPropulsion$Give = function (a) {
	return {$: 1, a: a};
};
var $elm$html$Html$Events$targetValue = A2(
	$elm$json$Json$Decode$at,
	_List_fromArray(
		['target', 'value']),
	$elm$json$Json$Decode$string);
var $author$project$HelmPropulsion$engineButton = F4(
	function (reading, engine, caption, enabled) {
		return A2(
			$elm$html$Html$button,
			_List_fromArray(
				[
					$elm$html$Html$Attributes$id(engine),
					$elm$html$Html$Attributes$classList(
					_List_fromArray(
						[
							_Utils_Tuple2(
							'active',
							_Utils_eq(reading.cE, engine))
						])),
					$elm$html$Html$Attributes$disabled(!enabled),
					$elm$html$Html$Events$onClick(
					$author$project$HelmPropulsion$Give(
						{dL: 'engine', aA: engine}))
				]),
			_List_fromArray(
				[
					$elm$html$Html$text(caption)
				]));
	});
var $author$project$HelmPropulsion$view = function (reading) {
	return A2(
		$elm$html$Html$div,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$class('propulsion-controls')
			]),
		_List_fromArray(
			[
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('control-label power-heading')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('PROPULSION '),
						A2(
						$elm$html$Html$label,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$class('diesel-routing'),
								$elm$html$Html$Attributes$hidden(!reading.eD)
							]),
						_List_fromArray(
							[
								A2(
								$elm$html$Html$select,
								_List_fromArray(
									[
										$elm$html$Html$Attributes$id('diesel-mode'),
										A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Diesel power'),
										$elm$html$Html$Attributes$disabled(!reading.gl),
										A2(
										$elm$html$Html$Events$on,
										'change',
										A2(
											$elm$json$Json$Decode$map,
											function (mode) {
												return $author$project$HelmPropulsion$Give(
													{dL: 'dieselMode', aA: mode});
											},
											$elm$html$Html$Events$targetValue))
									]),
								A2(
									$elm$core$List$map,
									function (mode) {
										return A2(
											$elm$html$Html$option,
											_List_fromArray(
												[
													$elm$html$Html$Attributes$value(mode.aA),
													$elm$html$Html$Attributes$selected(
													_Utils_eq(mode.aA, reading.fp))
												]),
											_List_fromArray(
												[
													$elm$html$Html$text(mode.hg)
												]));
									},
									reading.d2))
							]))
					])),
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('engine-switch')
					]),
				_List_fromArray(
					[
						A4($author$project$HelmPropulsion$engineButton, reading, 'electric', 'ELECTRIC', reading.gr),
						A4($author$project$HelmPropulsion$engineButton, reading, 'diesel', 'DIESEL', reading.f4)
					])),
				A2(
				$elm$html$Html$button,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('silent'),
						$elm$html$Html$Attributes$classList(
						_List_fromArray(
							[
								_Utils_Tuple2('silent-button', true),
								_Utils_Tuple2('active', reading.bB)
							])),
						$elm$html$Html$Attributes$disabled(!reading.f9),
						$elm$html$Html$Events$onClick(
						$author$project$HelmPropulsion$Give(
							{dL: 'silent', aA: ''}))
					]),
				_List_fromArray(
					[
						A2($elm$html$Html$i, _List_Nil, _List_Nil),
						$elm$html$Html$text(' SILENT RUNNING '),
						A2(
						$elm$html$Html$kbd,
						_List_Nil,
						_List_fromArray(
							[
								$elm$html$Html$text('R')
							]))
					])),
				A2(
				$elm$html$Html$span,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('ordered'),
						$elm$html$Html$Attributes$id('engine-hint')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text(reading.e)
					]))
			]));
};
var $author$project$HelmPropulsion$propulsionOrder = _Platform_outgoingPort(
	'propulsionOrder',
	function ($) {
		return $elm$json$Json$Encode$object(
			_List_fromArray(
				[
					_Utils_Tuple2(
					'kind',
					$elm$json$Json$Encode$string($.dL)),
					_Utils_Tuple2(
					'value',
					$elm$json$Json$Encode$string($.aA))
				]));
	});
var $author$project$HelmPropulsion$update = F2(
	function (msg, reading) {
		if (!msg.$) {
			var next = msg.a;
			return _Utils_Tuple2(next, $elm$core$Platform$Cmd$none);
		} else {
			var order = msg.a;
			return _Utils_Tuple2(
				reading,
				$author$project$HelmPropulsion$propulsionOrder(order));
		}
	});
var $author$project$HelmPropulsion$initial = {e: 'Quiet motors. Battery draining.', d2: _List_Nil, cE: 'electric', bB: false, eD: false, fp: 'charge', f4: true, f9: true, gl: false, gr: true};
var $author$project$HelmPropulsion$propulsionReading = _Platform_incomingPort(
	'propulsionReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (electricEnabled) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (routingEnabled) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (silentEnabled) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (dieselEnabled) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (dieselMode) {
											return A2(
												$elm$json$Json$Decode$andThen,
												function (routing) {
													return A2(
														$elm$json$Json$Decode$andThen,
														function (silent) {
															return A2(
																$elm$json$Json$Decode$andThen,
																function (engine) {
																	return A2(
																		$elm$json$Json$Decode$andThen,
																		function (modes) {
																			return A2(
																				$elm$json$Json$Decode$andThen,
																				function (hint) {
																					return $elm$json$Json$Decode$succeed(
																						{e: hint, d2: modes, cE: engine, bB: silent, eD: routing, fp: dieselMode, f4: dieselEnabled, f9: silentEnabled, gl: routingEnabled, gr: electricEnabled});
																				},
																				A2($elm$json$Json$Decode$field, 'hint', $elm$json$Json$Decode$string));
																		},
																		A2(
																			$elm$json$Json$Decode$field,
																			'modes',
																			$elm$json$Json$Decode$list(
																				A2(
																					$elm$json$Json$Decode$andThen,
																					function (value) {
																						return A2(
																							$elm$json$Json$Decode$andThen,
																							function (label) {
																								return $elm$json$Json$Decode$succeed(
																									{hg: label, aA: value});
																							},
																							A2($elm$json$Json$Decode$field, 'label', $elm$json$Json$Decode$string));
																					},
																					A2($elm$json$Json$Decode$field, 'value', $elm$json$Json$Decode$string)))));
																},
																A2($elm$json$Json$Decode$field, 'engine', $elm$json$Json$Decode$string));
														},
														A2($elm$json$Json$Decode$field, 'silent', $elm$json$Json$Decode$bool));
												},
												A2($elm$json$Json$Decode$field, 'routing', $elm$json$Json$Decode$bool));
										},
										A2($elm$json$Json$Decode$field, 'dieselMode', $elm$json$Json$Decode$string));
								},
								A2($elm$json$Json$Decode$field, 'dieselEnabled', $elm$json$Json$Decode$bool));
						},
						A2($elm$json$Json$Decode$field, 'silentEnabled', $elm$json$Json$Decode$bool));
				},
				A2($elm$json$Json$Decode$field, 'routingEnabled', $elm$json$Json$Decode$bool));
		},
		A2($elm$json$Json$Decode$field, 'electricEnabled', $elm$json$Json$Decode$bool)));
var $author$project$HelmPropulsion$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2($author$project$HelmPropulsion$initial, $elm$core$Platform$Cmd$none);
		},
		kb: $author$project$HelmPropulsion$view,
		kC: $author$project$HelmPropulsion$update,
		lf: function (_v1) {
			return $author$project$HelmPropulsion$propulsionReading($author$project$HelmPropulsion$Read);
		}
	});
var $author$project$SettingsPanel$Read = function (a) {
	return {$: 0, a: a};
};
var $elm$html$Html$h2 = _VirtualDom_node('h2');
var $author$project$SettingsPanel$Give = function (a) {
	return {$: 1, a: a};
};
var $author$project$SettingsPanel$give = function (kind) {
	return $author$project$SettingsPanel$Give(
		{A: false, dL: kind, hr: ''});
};
var $elm$html$Html$Attributes$checked = $elm$html$Html$Attributes$boolProperty('checked');
var $elm$html$Html$Events$targetChecked = A2(
	$elm$json$Json$Decode$at,
	_List_fromArray(
		['target', 'checked']),
	$elm$json$Json$Decode$bool);
var $elm$html$Html$Events$onCheck = function (tagger) {
	return A2(
		$elm$html$Html$Events$on,
		'change',
		A2($elm$json$Json$Decode$map, tagger, $elm$html$Html$Events$targetChecked));
};
var $author$project$SettingsPanel$invertLabel = function (r) {
	return A2(
		$elm$html$Html$label,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$class('rov-invert')
			]),
		_List_fromArray(
			[
				A2(
				$elm$html$Html$input,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('invert-rov-pitch'),
						$elm$html$Html$Attributes$type_('checkbox'),
						$elm$html$Html$Attributes$checked(r.cI),
						$elm$html$Html$Events$onCheck(
						function (on) {
							return $author$project$SettingsPanel$Give(
								{A: on, dL: 'invert', hr: ''});
						})
					]),
				_List_Nil),
				$elm$html$Html$text(' '),
				A2(
				$elm$html$Html$span,
				_List_Nil,
				_List_fromArray(
					[
						$elm$html$Html$text('Invert ROV pitch'),
						A2(
						$elm$html$Html$span,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$class('key-only')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text(' (keyboard and swipe)')
							]))
					]))
			]));
};
var $elm$html$Html$h3 = _VirtualDom_node('h3');
var $elm$html$Html$section = _VirtualDom_node('section');
var $author$project$SettingsPanel$keyboardSection = function (r) {
	return A2(
		$elm$html$Html$section,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$class('key-only'),
				A2($elm$html$Html$Attributes$attribute, 'aria-labelledby', 'shortcuts-title')
			]),
		_List_fromArray(
			[
				A2(
				$elm$html$Html$h3,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('shortcuts-title')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('Keyboard shortcuts')
					])),
				A2(
				$elm$html$Html$p,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('shortcut-status'),
						A2($elm$html$Html$Attributes$attribute, 'role', 'status')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text(r.et)
					])),
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('shortcut-list')
					]),
				A2(
					$elm$core$List$map,
					function (s) {
						return A2(
							$elm$html$Html$button,
							_List_fromArray(
								[
									$elm$html$Html$Attributes$type_('button'),
									A2($elm$html$Html$Attributes$attribute, 'data-shortcut', s.hr),
									$elm$html$Html$Events$onClick(
									$author$project$SettingsPanel$Give(
										{A: false, dL: 'choose', hr: s.hr}))
								]),
							_List_fromArray(
								[
									A2(
									$elm$html$Html$span,
									_List_Nil,
									_List_fromArray(
										[
											$elm$html$Html$text(s.hg)
										])),
									A2(
									$elm$html$Html$kbd,
									_List_Nil,
									_List_fromArray(
										[
											$elm$html$Html$text(s.ar)
										]))
								]));
					},
					r.fh)),
				A2(
				$elm$html$Html$button,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('reset-shortcuts'),
						$elm$html$Html$Events$onClick(
						$author$project$SettingsPanel$give('reset'))
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('Reset to defaults')
					]))
			]));
};
var $author$project$SettingsPanel$view = function (r) {
	return A2(
		$elm$html$Html$div,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$class('settings-panel')
			]),
		_List_fromArray(
			[
				A2(
				$elm$html$Html$button,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('close-settings'),
						$elm$html$Html$Attributes$class('dialog-close'),
						A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Close settings'),
						$elm$html$Html$Events$onClick(
						$author$project$SettingsPanel$give('close'))
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('×')
					])),
				A2(
				$elm$html$Html$h2,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('settings-title')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('Settings')
					])),
				$author$project$SettingsPanel$invertLabel(r),
				$author$project$SettingsPanel$keyboardSection(r)
			]));
};
var $author$project$SettingsPanel$settingsOrder = _Platform_outgoingPort(
	'settingsOrder',
	function ($) {
		return $elm$json$Json$Encode$object(
			_List_fromArray(
				[
					_Utils_Tuple2(
					'on',
					$elm$json$Json$Encode$bool($.A)),
					_Utils_Tuple2(
					'kind',
					$elm$json$Json$Encode$string($.dL)),
					_Utils_Tuple2(
					'action',
					$elm$json$Json$Encode$string($.hr))
				]));
	});
var $author$project$SettingsPanel$update = F2(
	function (msg, model) {
		if (!msg.$) {
			var r = msg.a;
			return _Utils_Tuple2(r, $elm$core$Platform$Cmd$none);
		} else {
			var order = msg.a;
			return _Utils_Tuple2(
				(order.dL === 'invert') ? _Utils_update(
					model,
					{cI: order.A}) : model,
				$author$project$SettingsPanel$settingsOrder(order));
		}
	});
var $author$project$SettingsPanel$settingsReading = _Platform_incomingPort(
	'settingsReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (shortcuts) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (status) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (invert) {
							return $elm$json$Json$Decode$succeed(
								{cI: invert, et: status, fh: shortcuts});
						},
						A2($elm$json$Json$Decode$field, 'invert', $elm$json$Json$Decode$bool));
				},
				A2($elm$json$Json$Decode$field, 'status', $elm$json$Json$Decode$string));
		},
		A2(
			$elm$json$Json$Decode$field,
			'shortcuts',
			$elm$json$Json$Decode$list(
				A2(
					$elm$json$Json$Decode$andThen,
					function (action) {
						return A2(
							$elm$json$Json$Decode$andThen,
							function (label) {
								return A2(
									$elm$json$Json$Decode$andThen,
									function (key) {
										return $elm$json$Json$Decode$succeed(
											{ar: key, hg: label, hr: action});
									},
									A2($elm$json$Json$Decode$field, 'key', $elm$json$Json$Decode$string));
							},
							A2($elm$json$Json$Decode$field, 'label', $elm$json$Json$Decode$string));
					},
					A2($elm$json$Json$Decode$field, 'action', $elm$json$Json$Decode$string))))));
var $author$project$SettingsPanel$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2(
				{cI: false, et: 'Select a shortcut, then press the replacement key.', fh: _List_Nil},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$SettingsPanel$view,
		kC: $author$project$SettingsPanel$update,
		lf: function (_v1) {
			return $author$project$SettingsPanel$settingsReading($author$project$SettingsPanel$Read);
		}
	});
var $author$project$ResourcePanel$label = function (key) {
	switch (key) {
		case 'battery':
			return '▰ \u00A0 BATTERY';
		case 'oxygen':
			return '◌ \u00A0 OXYGEN';
		default:
			return '◒ \u00A0 DIESEL FUEL';
	}
};
var $author$project$ResourcePanel$levelColor = function (level) {
	return (level < 20) ? 'var(--red)' : '';
};
var $author$project$ResourcePanel$gauge = function (g) {
	return A2(
		$elm$html$Html$div,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$class('resource')
			]),
		_List_fromArray(
			[
				A2(
				$elm$html$Html$span,
				_List_Nil,
				_List_fromArray(
					[
						$elm$html$Html$text(
						$author$project$ResourcePanel$label(g.ar))
					])),
				A2(
				$elm$html$Html$b,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id(g.ar + '-value'),
						A2(
						$elm$html$Html$Attributes$style,
						'color',
						$author$project$ResourcePanel$levelColor(g.hh))
					]),
				_List_fromArray(
					[
						$elm$html$Html$text(g.av)
					])),
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('bar')
					]),
				_List_fromArray(
					[
						A2(
						$elm$html$Html$i,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id(g.ar + '-bar'),
								A2(
								$elm$html$Html$Attributes$style,
								'width',
								$elm$core$String$fromFloat(g.hh) + '%')
							]),
						_List_Nil)
					]))
			]));
};
var $author$project$ResourcePanel$gauges = function (r) {
	var describe = F3(
		function (key, level, condition) {
			return {
				ar: key,
				av: $elm$core$String$fromInt(
					$elm$core$Basics$round(level)) + (((condition < 100) ? (' / ' + $elm$core$String$fromInt(
					$elm$core$Basics$floor(condition))) : '') + '%'),
				hh: level
			};
		});
	return _List_fromArray(
		[
			A3(describe, 'battery', r.ev, r.i9),
			A3(describe, 'oxygen', r.hB, 100),
			A3(describe, 'fuel', r.gR, r.ii)
		]);
};
var $author$project$ResourcePanel$original = A2(
	$elm$core$List$map,
	function (_v0) {
		var key = _v0.a;
		var value = _v0.b;
		return A2(
			$elm$html$Html$div,
			_List_fromArray(
				[
					$elm$html$Html$Attributes$class('resource')
				]),
			_List_fromArray(
				[
					A2(
					$elm$html$Html$span,
					_List_Nil,
					_List_fromArray(
						[
							$elm$html$Html$text(
							$author$project$ResourcePanel$label(key))
						])),
					A2(
					$elm$html$Html$b,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id(key + '-value')
						]),
					_List_fromArray(
						[
							$elm$html$Html$text(value)
						])),
					A2(
					$elm$html$Html$div,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$class('bar')
						]),
					_List_fromArray(
						[
							A2(
							$elm$html$Html$i,
							_List_fromArray(
								[
									$elm$html$Html$Attributes$id(key + '-bar')
								]),
							_List_Nil)
						]))
				]));
	},
	_List_fromArray(
		[
			_Utils_Tuple2('battery', '92%'),
			_Utils_Tuple2('oxygen', '100%'),
			_Utils_Tuple2('fuel', '86%')
		]));
var $author$project$ResourcePanel$view = function (reading) {
	return A2(
		$elm$html$Html$section,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$class('resources')
			]),
		function () {
			if (reading.$ === 1) {
				return $author$project$ResourcePanel$original;
			} else {
				var r = reading.a;
				return A2(
					$elm$core$List$map,
					$author$project$ResourcePanel$gauge,
					$author$project$ResourcePanel$gauges(r));
			}
		}());
};
var $author$project$ResourcePanel$resourceReading = _Platform_incomingPort(
	'resourceReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (batteryBank) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (fuelTank) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (battery) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (oxygen) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (fuel) {
											return $elm$json$Json$Decode$succeed(
												{gR: fuel, hB: oxygen, ev: battery, ii: fuelTank, i9: batteryBank});
										},
										A2($elm$json$Json$Decode$field, 'fuel', $elm$json$Json$Decode$float));
								},
								A2($elm$json$Json$Decode$field, 'oxygen', $elm$json$Json$Decode$float));
						},
						A2($elm$json$Json$Decode$field, 'battery', $elm$json$Json$Decode$float));
				},
				A2($elm$json$Json$Decode$field, 'fuelTank', $elm$json$Json$Decode$float));
		},
		A2($elm$json$Json$Decode$field, 'batteryBank', $elm$json$Json$Decode$float)));
var $author$project$ResourcePanel$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2($elm$core$Maybe$Nothing, $elm$core$Platform$Cmd$none);
		},
		kb: $author$project$ResourcePanel$view,
		kC: F2(
			function (reading, _v1) {
				return _Utils_Tuple2(
					$elm$core$Maybe$Just(reading),
					$elm$core$Platform$Cmd$none);
			}),
		lf: function (_v2) {
			return $author$project$ResourcePanel$resourceReading($elm$core$Basics$identity);
		}
	});
var $author$project$OperationCard$Read = function (a) {
	return {$: 0, a: a};
};
var $author$project$OperationCard$Give = function (a) {
	return {$: 1, a: a};
};
var $author$project$OperationCard$startButton = function (r) {
	return A2(
		$elm$html$Html$button,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$id('start-rescue'),
				$elm$html$Html$Attributes$hidden((!r.R) || (r.cO || r.bS)),
				$elm$html$Html$Attributes$disabled(!r.b4),
				$elm$html$Html$Events$onClick(
				$author$project$OperationCard$Give('start-rescue'))
			]),
		_List_fromArray(
			[
				$elm$html$Html$text(
				r.e3 ? 'RESCUE UNDERWAY' : 'START RESCUE HERE')
			]));
};
var $author$project$OperationCard$view = function (reading) {
	if (reading.$ === 1) {
		return A2(
			$elm$html$Html$section,
			_List_fromArray(
				[
					$elm$html$Html$Attributes$id('operation-card'),
					$elm$html$Html$Attributes$class('operation-card hidden')
				]),
			_List_fromArray(
				[
					A2(
					$elm$html$Html$div,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$class('section-heading')
						]),
					_List_fromArray(
						[
							$elm$html$Html$text('ON STATION '),
							A2(
							$elm$html$Html$span,
							_List_fromArray(
								[
									$elm$html$Html$Attributes$id('operation-range')
								]),
							_List_Nil)
						])),
					A2(
					$elm$html$Html$p,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('operation-advice')
						]),
					_List_Nil),
					A2(
					$elm$html$Html$button,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('start-rescue'),
							$elm$html$Html$Events$onClick(
							$author$project$OperationCard$Give('start-rescue'))
						]),
					_List_fromArray(
						[
							$elm$html$Html$text('START RESCUE HERE')
						])),
					A2(
					$elm$html$Html$button,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('approach-site'),
							$elm$html$Html$Events$onClick(
							$author$project$OperationCard$Give('approach'))
						]),
					_List_fromArray(
						[
							$elm$html$Html$text('PLOT RESCUE APPROACH')
						])),
					A2(
					$elm$html$Html$button,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('hold-position'),
							$elm$html$Html$Events$onClick(
							$author$project$OperationCard$Give('hold'))
						]),
					_List_fromArray(
						[
							$elm$html$Html$text('ALL STOP / HOLD DEPTH')
						]))
				]));
	} else {
		var r = reading.a;
		return A2(
			$elm$html$Html$section,
			_List_fromArray(
				[
					$elm$html$Html$Attributes$id('operation-card'),
					$elm$html$Html$Attributes$classList(
					_List_fromArray(
						[
							_Utils_Tuple2('operation-card', true),
							_Utils_Tuple2('hidden', !r.R)
						]))
				]),
			_List_fromArray(
				[
					A2(
					$elm$html$Html$div,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$class('section-heading')
						]),
					_List_fromArray(
						[
							$elm$html$Html$text('ON STATION '),
							A2(
							$elm$html$Html$span,
							_List_fromArray(
								[
									$elm$html$Html$Attributes$id('operation-range')
								]),
							_List_fromArray(
								[
									$elm$html$Html$text(r.hm)
								]))
						])),
					A2(
					$elm$html$Html$p,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('operation-advice')
						]),
					_List_fromArray(
						[
							$elm$html$Html$text(r.bu)
						])),
					$author$project$OperationCard$startButton(r),
					A2(
					$elm$html$Html$button,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('approach-site'),
							$elm$html$Html$Attributes$disabled(!r.cb),
							$elm$html$Html$Events$onClick(
							$author$project$OperationCard$Give('approach'))
						]),
					_List_fromArray(
						[
							$elm$html$Html$text(
							r.cO ? 'PLOT SURVEY APPROACH' : 'PLOT RESCUE APPROACH')
						])),
					A2(
					$elm$html$Html$button,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('hold-position'),
							$elm$html$Html$Attributes$disabled(!r.b0),
							$elm$html$Html$Events$onClick(
							$author$project$OperationCard$Give('hold'))
						]),
					_List_fromArray(
						[
							$elm$html$Html$text('ALL STOP / HOLD DEPTH')
						]))
				]));
	}
};
var $author$project$OperationCard$describe = function (r) {
	return {
		hm: function () {
			var _v0 = r.g2;
			if (_v0.$ === 1) {
				return '';
			} else {
				var site = _v0.a;
				return _Utils_eq(
					r.hR,
					$elm$core$Maybe$Just(false)) ? 'POSITION UNCONFIRMED' : ($elm$core$String$fromInt(
					$elm$core$Basics$round(site.$8)) + (' M · Hull ' + ($elm$core$String$fromInt(
					$elm$core$Basics$ceiling(site.gX)) + '%')));
			}
		}(),
		bu: r.bu,
		cO: r.hT === 'survey',
		e3: A2(
			$elm$core$Maybe$withDefault,
			false,
			A2(
				$elm$core$Maybe$map,
				function ($) {
					return $.ed;
				},
				r.R)),
		bS: A2(
			$elm$core$Maybe$withDefault,
			false,
			A2(
				$elm$core$Maybe$map,
				function ($) {
					return $.bS;
				},
				r.R)),
		R: !_Utils_eq(r.R, $elm$core$Maybe$Nothing),
		b0: r.b0,
		b4: r.b4,
		cb: r.cb
	};
};
var $author$project$OperationCard$operationOrder = _Platform_outgoingPort('operationOrder', $elm$json$Json$Encode$string);
var $author$project$OperationCard$update = F2(
	function (msg, reading) {
		if (!msg.$) {
			var next = msg.a;
			return _Utils_Tuple2(
				$elm$core$Maybe$Just(
					$author$project$OperationCard$describe(next)),
				$elm$core$Platform$Cmd$none);
		} else {
			var order = msg.a;
			return _Utils_Tuple2(
				reading,
				$author$project$OperationCard$operationOrder(order));
		}
	});
var $author$project$OperationCard$operationReading = _Platform_incomingPort(
	'operationReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (approachEnabled) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (startEnabled) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (holdEnabled) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (operation) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (mission) {
											return A2(
												$elm$json$Json$Decode$andThen,
												function (located) {
													return A2(
														$elm$json$Json$Decode$andThen,
														function (advice) {
															return A2(
																$elm$json$Json$Decode$andThen,
																function (site) {
																	return $elm$json$Json$Decode$succeed(
																		{g2: site, bu: advice, hR: located, hT: mission, R: operation, b0: holdEnabled, b4: startEnabled, cb: approachEnabled});
																},
																A2(
																	$elm$json$Json$Decode$field,
																	'site',
																	$elm$json$Json$Decode$oneOf(
																		_List_fromArray(
																			[
																				$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
																				A2(
																				$elm$json$Json$Decode$map,
																				$elm$core$Maybe$Just,
																				A2(
																					$elm$json$Json$Decode$andThen,
																					function (distance) {
																						return A2(
																							$elm$json$Json$Decode$andThen,
																							function (hull) {
																								return $elm$json$Json$Decode$succeed(
																									{gX: hull, $8: distance});
																							},
																							A2($elm$json$Json$Decode$field, 'hull', $elm$json$Json$Decode$float));
																					},
																					A2($elm$json$Json$Decode$field, 'distance', $elm$json$Json$Decode$float)))
																			]))));
														},
														A2($elm$json$Json$Decode$field, 'advice', $elm$json$Json$Decode$string));
												},
												A2(
													$elm$json$Json$Decode$field,
													'located',
													$elm$json$Json$Decode$oneOf(
														_List_fromArray(
															[
																$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
																A2($elm$json$Json$Decode$map, $elm$core$Maybe$Just, $elm$json$Json$Decode$bool)
															]))));
										},
										A2($elm$json$Json$Decode$field, 'mission', $elm$json$Json$Decode$string));
								},
								A2(
									$elm$json$Json$Decode$field,
									'operation',
									$elm$json$Json$Decode$oneOf(
										_List_fromArray(
											[
												$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
												A2(
												$elm$json$Json$Decode$map,
												$elm$core$Maybe$Just,
												A2(
													$elm$json$Json$Decode$andThen,
													function (completed) {
														return A2(
															$elm$json$Json$Decode$andThen,
															function (active) {
																return $elm$json$Json$Decode$succeed(
																	{ed: active, bS: completed});
															},
															A2($elm$json$Json$Decode$field, 'active', $elm$json$Json$Decode$bool));
													},
													A2($elm$json$Json$Decode$field, 'completed', $elm$json$Json$Decode$bool)))
											]))));
						},
						A2($elm$json$Json$Decode$field, 'holdEnabled', $elm$json$Json$Decode$bool));
				},
				A2($elm$json$Json$Decode$field, 'startEnabled', $elm$json$Json$Decode$bool));
		},
		A2($elm$json$Json$Decode$field, 'approachEnabled', $elm$json$Json$Decode$bool)));
var $author$project$OperationCard$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2($elm$core$Maybe$Nothing, $elm$core$Platform$Cmd$none);
		},
		kb: $author$project$OperationCard$view,
		kC: $author$project$OperationCard$update,
		lf: function (_v1) {
			return $author$project$OperationCard$operationReading($author$project$OperationCard$Read);
		}
	});
var $elm$virtual_dom$VirtualDom$map = _VirtualDom_map;
var $elm$html$Html$map = $elm$virtual_dom$VirtualDom$map;
var $author$project$PatrolDifficulty$Slide = F2(
	function (a, b) {
		return {$: 0, a: a, b: b};
	});
var $elm$html$Html$small = _VirtualDom_node('small');
var $author$project$PatrolDifficulty$Toggle = F2(
	function (a, b) {
		return {$: 1, a: a, b: b};
	});
var $elm$html$Html$output = _VirtualDom_node('output');
var $elm$html$Html$details = _VirtualDom_node('details');
var $elm$html$Html$Events$alwaysStop = function (x) {
	return _Utils_Tuple2(x, true);
};
var $elm$virtual_dom$VirtualDom$MayStopPropagation = function (a) {
	return {$: 1, a: a};
};
var $elm$html$Html$Events$stopPropagationOn = F2(
	function (event, decoder) {
		return A2(
			$elm$virtual_dom$VirtualDom$on,
			event,
			$elm$virtual_dom$VirtualDom$MayStopPropagation(decoder));
	});
var $elm$html$Html$Events$onInput = function (tagger) {
	return A2(
		$elm$html$Html$Events$stopPropagationOn,
		'input',
		A2(
			$elm$json$Json$Decode$map,
			$elm$html$Html$Events$alwaysStop,
			A2($elm$json$Json$Decode$map, tagger, $elm$html$Html$Events$targetValue)));
};
var $author$project$PatrolDifficulty$Slider = F6(
	function (range, label, value, low, high, set) {
		return {gM: low, ch: set, gU: high, hg: label, hm: range, aA: value};
	});
var $author$project$PatrolDifficulty$sliders = function (model) {
	return _List_fromArray(
		[
			A6(
			$author$project$PatrolDifficulty$Slider,
			$author$project$Sim$Difficulty$damageRange,
			'Damage advantage',
			model.hv,
			'Enemy advantage',
			'Player advantage',
			F2(
				function (n, settings) {
					return _Utils_update(
						settings,
						{hv: n});
				})),
			A6(
			$author$project$PatrolDifficulty$Slider,
			$author$project$Sim$Difficulty$detectionRange,
			'Enemy detection sensitivity',
			model.iA,
			'Hard to detect',
			'Easy to detect',
			F2(
				function (n, settings) {
					return _Utils_update(
						settings,
						{iA: n});
				})),
			A6(
			$author$project$PatrolDifficulty$Slider,
			$author$project$Sim$Difficulty$pingDetectionRange,
			'Chance either side hears a ping',
			model.jC,
			'Never',
			'Likely nearby',
			F2(
				function (n, settings) {
					return _Utils_update(
						settings,
						{jC: n});
				})),
			A6(
			$author$project$PatrolDifficulty$Slider,
			$author$project$Sim$Difficulty$depthStealthRange,
			'Depth protection from detection',
			model.jk,
			'Weak',
			'Strong',
			F2(
				function (n, settings) {
					return _Utils_update(
						settings,
						{jk: n});
				})),
			A6(
			$author$project$PatrolDifficulty$Slider,
			$author$project$Sim$Difficulty$pursuitRange,
			'Enemy pursuit persistence',
			model.h_,
			'Careless',
			'Relentless',
			F2(
				function (n, settings) {
					return _Utils_update(
						settings,
						{h_: n});
				}))
		]);
};
var $elm$html$Html$summary = _VirtualDom_node('summary');
var $elm$core$String$toLower = _String_toLower;
var $author$project$PatrolDifficulty$Switch = F5(
	function (id, label, value, enabled, set) {
		return {dE: id, ch: set, hg: label, aA: value, cU: enabled};
	});
var $author$project$PatrolDifficulty$longPatrolId = 'longPatrol';
var $author$project$PatrolDifficulty$switches = function (model) {
	return _List_fromArray(
		[
			A5(
			$author$project$PatrolDifficulty$Switch,
			'showSuspicion',
			'Show enemy suspicion and detection',
			model.jH,
			$elm$core$Basics$always(true),
			F2(
				function (on, settings) {
					return _Utils_update(
						settings,
						{jH: on});
				})),
			A5(
			$author$project$PatrolDifficulty$Switch,
			'airSupport',
			'Enemy air support',
			model.iV,
			$elm$core$Basics$always(true),
			F2(
				function (on, settings) {
					return _Utils_update(
						settings,
						{iV: on});
				})),
			A5(
			$author$project$PatrolDifficulty$Switch,
			$author$project$PatrolDifficulty$longPatrolId,
			'Longer mission (contacts start out of sonar range)',
			model.dm,
			$elm$core$Basics$always(true),
			F2(
				function (on, settings) {
					return _Utils_update(
						settings,
						{dm: on});
				})),
			A5(
			$author$project$PatrolDifficulty$Switch,
			'satellite',
			'Classified satellite photography',
			model.iO,
			$elm$core$Basics$always(true),
			F2(
				function (on, settings) {
					return _Utils_update(
						settings,
						{iO: on});
				})),
			A5(
			$author$project$PatrolDifficulty$Switch,
			'drone',
			'External ROV',
			model.ke,
			$elm$core$Basics$always(true),
			F2(
				function (on, settings) {
					return _Utils_update(
						settings,
						{ke: on});
				})),
			A5(
			$author$project$PatrolDifficulty$Switch,
			'omniscientChart',
			'Exact enemy positions on chart',
			model.jR,
			$elm$core$Basics$always(true),
			F2(
				function (on, settings) {
					return _Utils_update(
						settings,
						{jR: on});
				})),
			A5(
			$author$project$PatrolDifficulty$Switch,
			'orbitCamera',
			'External orbit camera (Turn off for more realism)',
			model.jf,
			$elm$core$Basics$always(true),
			F2(
				function (on, settings) {
					return _Utils_update(
						settings,
						{jf: on});
				})),
			A5(
			$author$project$PatrolDifficulty$Switch,
			'instantReplay',
			'Instant replay',
			model.jy,
			$elm$core$Basics$always(true),
			F2(
				function (on, settings) {
					return _Utils_update(
						settings,
						{jy: on});
				})),
			A5(
			$author$project$PatrolDifficulty$Switch,
			'enemyReplay',
			'Also instant-replay enemy events (even less realism)',
			model.jc,
			function ($) {
				return $.jy;
			},
			F2(
				function (on, settings) {
					return _Utils_update(
						settings,
						{jc: on});
				})),
			A5(
			$author$project$PatrolDifficulty$Switch,
			'torpedoCam',
			'TorpedoCam: follow your torpedoes in Orbit (even less realism)',
			model.i8,
			function ($) {
				return $.jf;
			},
			F2(
				function (on, settings) {
					return _Utils_update(
						settings,
						{i8: on});
				}))
		]);
};
var $author$project$PatrolDifficulty$view = F2(
	function (playtime, model) {
		var checkbox = function (_switch) {
			return A2(
				$elm$html$Html$label,
				_List_Nil,
				_Utils_ap(
					_List_fromArray(
						[
							$elm$html$Html$text(_switch.hg),
							A2(
							$elm$html$Html$input,
							_List_fromArray(
								[
									$elm$html$Html$Attributes$type_('checkbox'),
									A2($elm$html$Html$Attributes$attribute, 'data-difficulty', _switch.dE),
									$elm$html$Html$Attributes$checked(_switch.aA),
									$elm$html$Html$Attributes$disabled(
									!_switch.cU(model)),
									$elm$html$Html$Events$onCheck(
									$author$project$PatrolDifficulty$Toggle(_switch))
								]),
							_List_Nil)
						]),
					_Utils_eq(_switch.dE, $author$project$PatrolDifficulty$longPatrolId) ? _List_fromArray(
						[
							A2(
							$elm$html$Html$small,
							_List_fromArray(
								[
									A2($elm$html$Html$Attributes$attribute, 'role', 'status')
								]),
							_List_fromArray(
								[
									$elm$html$Html$text(
									'Estimated play time · ' + $elm$core$String$toLower(playtime))
								]))
						]) : _List_Nil));
		};
		var range = function (slider) {
			return A2(
				$elm$html$Html$label,
				_List_Nil,
				_List_fromArray(
					[
						$elm$html$Html$text(slider.hg),
						A2(
						$elm$html$Html$output,
						_List_Nil,
						_List_fromArray(
							[
								$elm$html$Html$text(
								$elm$core$String$fromFloat(slider.aA))
							])),
						A2(
						$elm$html$Html$input,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$type_('range'),
								A2($elm$html$Html$Attributes$attribute, 'data-difficulty', slider.hm.dE),
								$elm$html$Html$Attributes$min(
								$elm$core$String$fromFloat(slider.hm.ae)),
								$elm$html$Html$Attributes$max(
								$elm$core$String$fromFloat(slider.hm.kJ)),
								$elm$html$Html$Attributes$step(
								$elm$core$String$fromFloat(slider.hm.ka)),
								$elm$html$Html$Attributes$value(
								$elm$core$String$fromFloat(slider.aA)),
								$elm$html$Html$Events$onInput(
								$author$project$PatrolDifficulty$Slide(slider))
							]),
						_List_Nil),
						A2(
						$elm$html$Html$small,
						_List_Nil,
						_List_fromArray(
							[
								$elm$html$Html$text(slider.gM + (' ↔ ' + slider.gU))
							]))
					]));
		};
		return A2(
			$elm$html$Html$details,
			_List_fromArray(
				[
					$elm$html$Html$Attributes$class('patrol-difficulty')
				]),
			_List_fromArray(
				[
					A2(
					$elm$html$Html$summary,
					_List_Nil,
					_List_fromArray(
						[
							$elm$html$Html$text('Difficulty and realism')
						])),
					A2(
					$elm$html$Html$div,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('difficulty-options')
						]),
					_Utils_ap(
						A2(
							$elm$core$List$map,
							range,
							$author$project$PatrolDifficulty$sliders(model)),
						A2(
							$elm$core$List$map,
							checkbox,
							$author$project$PatrolDifficulty$switches(model))))
				]));
	});
var $elm$html$Html$legend = _VirtualDom_node('legend');
var $author$project$MissionPicker$SetTime = function (a) {
	return {$: 3, a: a};
};
var $author$project$MissionPicker$Transfer = F3(
	function (a, b, c) {
		return {$: 14, a: a, b: b, c: c};
	});
var $elm$html$Html$fieldset = _VirtualDom_node('fieldset');
var $elm$html$Html$Attributes$alt = $elm$html$Html$Attributes$stringProperty('alt');
var $elm$html$Html$img = _VirtualDom_node('img');
var $elm$html$Html$Attributes$src = function (url) {
	return A2(
		$elm$html$Html$Attributes$stringProperty,
		'src',
		_VirtualDom_noJavaScriptOrHtmlUri(url));
};
var $author$project$MissionPicker$Load = function (a) {
	return {$: 13, a: a};
};
var $author$project$MissionPicker$Save = function (a) {
	return {$: 10, a: a};
};
var $author$project$MissionPicker$Cancel = {$: 12};
var $author$project$MissionPicker$Confirm = function (a) {
	return {$: 11, a: a};
};
var $author$project$MissionPicker$slotView = F2(
	function (model, slot) {
		var number = $elm$core$String$fromInt(slot.dE);
		var action = F3(
			function (label, msg, unavailable) {
				return A2(
					$elm$html$Html$button,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$type_('button'),
							A2($elm$html$Html$Attributes$attribute, 'aria-label', label + (' slot ' + number)),
							$elm$html$Html$Attributes$disabled(model.as || unavailable),
							$elm$html$Html$Events$onClick(msg)
						]),
					_List_fromArray(
						[
							$elm$html$Html$text(label)
						]));
			});
		var buttons = _Utils_eq(
			model.L,
			$elm$core$Maybe$Just(slot)) ? _List_fromArray(
			[
				A2(
				$elm$html$Html$span,
				_List_Nil,
				_List_fromArray(
					[
						$elm$html$Html$text('Replace slot ' + (number + '?'))
					])),
				A3(
				action,
				'Overwrite',
				$author$project$MissionPicker$Confirm(slot),
				false),
				A3(action, 'Cancel', $author$project$MissionPicker$Cancel, false)
			]) : _List_fromArray(
			[
				A3(
				action,
				'Save',
				$author$project$MissionPicker$Save(slot),
				!model._.cP),
				A3(
				action,
				'Load',
				$author$project$MissionPicker$Load(slot),
				slot.r === ''),
				A3(
				action,
				'Export',
				A3($author$project$MissionPicker$Transfer, 'export-slot', slot.dE, slot.r),
				slot.r === ''),
				A3(
				action,
				'Import',
				A3($author$project$MissionPicker$Transfer, 'import-slot', slot.dE, slot.r),
				false)
			]);
		return A2(
			$elm$html$Html$div,
			_List_fromArray(
				[
					$elm$html$Html$Attributes$class('patrol-slot')
				]),
			_List_fromArray(
				[
					(slot.Y === '') ? A2(
					$elm$html$Html$span,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$class('slot-number')
						]),
					_List_fromArray(
						[
							$elm$html$Html$text(number)
						])) : A2(
					$elm$html$Html$img,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$src(slot.Y),
							$elm$html$Html$Attributes$alt(''),
							$elm$html$Html$Attributes$class('slot-image')
						]),
					_List_Nil),
					A2(
					$elm$html$Html$div,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$class('slot-caption')
						]),
					_List_fromArray(
						[
							A2(
							$elm$html$Html$b,
							_List_Nil,
							_List_fromArray(
								[
									$elm$html$Html$text('Slot ' + number)
								])),
							A2(
							$elm$html$Html$small,
							_List_Nil,
							_List_fromArray(
								[
									$elm$html$Html$text(slot.hg)
								]))
						])),
					A2(
					$elm$html$Html$div,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$class('slot-actions')
						]),
					buttons)
				]));
	});
var $author$project$MissionPicker$SetWeather = function (a) {
	return {$: 4, a: a};
};
var $author$project$MissionPicker$SetChanging = function (a) {
	return {$: 5, a: a};
};
var $author$project$MissionPicker$Choice = F2(
	function (id, name) {
		return {dE: id, cn: name};
	});
var $elm$core$List$maybeCons = F3(
	function (f, mx, xs) {
		var _v0 = f(mx);
		if (!_v0.$) {
			var x = _v0.a;
			return A2($elm$core$List$cons, x, xs);
		} else {
			return xs;
		}
	});
var $elm$core$List$filterMap = F2(
	function (f, xs) {
		return A3(
			$elm$core$List$foldr,
			$elm$core$List$maybeCons(f),
			_List_Nil,
			xs);
	});
var $author$project$Sim$Environment$timeHours = function (id) {
	switch (id) {
		case 'dawn':
			return $elm$core$Maybe$Just(
				{gW: 6, cn: 'Dawn'});
		case 'day':
			return $elm$core$Maybe$Just(
				{gW: 12, cn: 'Day'});
		case 'dusk':
			return $elm$core$Maybe$Just(
				{gW: 18, cn: 'Dusk'});
		case 'night':
			return $elm$core$Maybe$Just(
				{gW: 22, cn: 'Night'});
		default:
			return $elm$core$Maybe$Nothing;
	}
};
var $author$project$MissionPicker$timeChoices = A2(
	$elm$core$List$filterMap,
	function (time) {
		return A2(
			$elm$core$Maybe$map,
			function (entry) {
				return A2($author$project$MissionPicker$Choice, time, entry.cn);
			},
			$author$project$Sim$Environment$timeHours(time));
	},
	$author$project$Sim$Environment$timeIds);
var $author$project$MissionPicker$conditionMenu = F6(
	function (title, elementId, accessible, choices, current, change) {
		var item = function (choice) {
			return A2(
				$elm$html$Html$option,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$value(choice.dE),
						$elm$html$Html$Attributes$selected(
						_Utils_eq(choice.dE, current))
					]),
				_List_fromArray(
					[
						$elm$html$Html$text(choice.cn)
					]));
		};
		return A2(
			$elm$html$Html$label,
			_List_Nil,
			_List_fromArray(
				[
					$elm$html$Html$text(title),
					A2(
					$elm$html$Html$span,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$class('select-wrap')
						]),
					_List_fromArray(
						[
							A2(
							$elm$html$Html$select,
							_List_fromArray(
								[
									$elm$html$Html$Attributes$id(elementId),
									A2($elm$html$Html$Attributes$attribute, 'aria-label', accessible),
									$elm$html$Html$Events$onInput(change)
								]),
							A2(
								$elm$core$List$map,
								item,
								A2(
									$elm$core$List$cons,
									{dE: 'random', cn: 'Random'},
									choices)))
						]))
				]));
	});
var $author$project$MissionPicker$Choose = function (a) {
	return {$: 0, a: a};
};
var $author$project$PatrolMission$estimatedMinutes = F2(
	function (longer, mission) {
		var _v0 = longer ? mission.eV.f : mission.eV.g;
		var low = _v0.a;
		var high = _v0.b;
		return $elm$core$String$fromInt(low) + ('–' + ($elm$core$String$fromInt(high) + ' MIN'));
	});
var $author$project$MissionPicker$missionButton = F3(
	function (longer, selected, choice) {
		var mission = $author$project$PatrolMission$briefing(choice);
		var active = _Utils_eq(selected, choice);
		return A2(
			$elm$html$Html$button,
			_List_fromArray(
				[
					$elm$html$Html$Attributes$type_('button'),
					$elm$html$Html$Attributes$classList(
					_List_fromArray(
						[
							_Utils_Tuple2('mission-option', true),
							_Utils_Tuple2('active', active)
						])),
					A2($elm$html$Html$Attributes$attribute, 'data-mission', mission.dE),
					A2(
					$elm$html$Html$Attributes$attribute,
					'aria-pressed',
					active ? 'true' : 'false'),
					$elm$html$Html$Events$onClick(
					$author$project$MissionPicker$Choose(choice))
				]),
			_List_fromArray(
				[
					A2(
					$elm$html$Html$span,
					_List_fromArray(
						[
							A2($elm$html$Html$Attributes$attribute, 'aria-hidden', 'true')
						]),
					_List_Nil),
					A2(
					$elm$html$Html$div,
					_List_Nil,
					_List_fromArray(
						[
							A2(
							$elm$html$Html$b,
							_List_Nil,
							_List_fromArray(
								[
									$elm$html$Html$text(mission.cn)
								])),
							A2(
							$elm$html$Html$small,
							_List_Nil,
							_List_fromArray(
								[
									$elm$html$Html$text(mission.kM)
								]))
						])),
					A2(
					$elm$html$Html$span,
					_List_Nil,
					_List_fromArray(
						[
							$elm$html$Html$text(
							A2($author$project$PatrolMission$estimatedMinutes, longer, mission))
						]))
				]));
	});
var $author$project$Sim$Environment$weather = function (id) {
	switch (id) {
		case 0:
			return {cn: 'Clear', j9: 0, dS: 9, C: 0.12, kq: 0, iS: 0.55, iT: 0.75, G: 1};
		case 1:
			return {cn: 'Cloudy', j9: 0, dS: 22, C: 0.82, kq: 0, iS: 1, iT: 1, G: 0.82};
		case 2:
			return {cn: 'Rain', j9: 0.6, dS: 38, C: 0.95, kq: 0, iS: 1.45, iT: 1.2, G: 0.65};
		case 3:
			return {cn: 'Storm', j9: 1, dS: 65, C: 1, kq: 1, iS: 2.6, iT: 1.55, G: 0.46};
		default:
			return {cn: 'Dense fog', j9: 0, dS: 7, C: 0.91, kq: 0, iS: 0.45, iT: 0.76, G: 0.15};
	}
};
var $author$project$MissionPicker$weatherChoices = A2(
	$elm$core$List$map,
	function (id) {
		return A2(
			$author$project$MissionPicker$Choice,
			$author$project$Sim$Environment$weatherIdName(id),
			$author$project$Sim$Environment$weather(id).cn);
	},
	$author$project$Sim$Environment$weatherIds);
var $author$project$MissionPicker$ChangeDifficulty = function (a) {
	return {$: 6, a: a};
};
var $author$project$PatrolMission$startingTorpedoes = 8;
var $author$project$MissionPicker$view = function (model) {
	var selectedMission = $author$project$PatrolMission$briefing(model.ai);
	return A2(
		$elm$html$Html$div,
		_List_Nil,
		_List_fromArray(
			[
				A2(
				$elm$html$Html$details,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('patrol-slots')
					]),
				_List_fromArray(
					[
						A2(
						$elm$html$Html$summary,
						_List_Nil,
						_List_fromArray(
							[
								$elm$html$Html$text('Save slots and transfers')
							])),
						A2(
						$elm$html$Html$div,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$class('slot-list')
							]),
						A2(
							$elm$core$List$map,
							$author$project$MissionPicker$slotView(model),
							model._.cV)),
						A2(
						$elm$html$Html$div,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$class('transfer-actions')
							]),
						_List_fromArray(
							[
								A2(
								$elm$html$Html$button,
								_List_fromArray(
									[
										$elm$html$Html$Attributes$type_('button'),
										$elm$html$Html$Attributes$disabled(!model._.cP),
										$elm$html$Html$Events$onClick(
										A3($author$project$MissionPicker$Transfer, 'export-current', 0, ''))
									]),
								_List_fromArray(
									[
										$elm$html$Html$text('Export current patrol')
									])),
								A2(
								$elm$html$Html$button,
								_List_fromArray(
									[
										$elm$html$Html$Attributes$type_('button'),
										$elm$html$Html$Events$onClick(
										A3($author$project$MissionPicker$Transfer, 'export-state', 0, ''))
									]),
								_List_fromArray(
									[
										$elm$html$Html$text('Export entire game')
									])),
								A2(
								$elm$html$Html$button,
								_List_fromArray(
									[
										$elm$html$Html$Attributes$type_('button'),
										$elm$html$Html$Events$onClick(
										A3($author$project$MissionPicker$Transfer, 'import-state', 0, ''))
									]),
								_List_fromArray(
									[
										$elm$html$Html$text('Import entire game')
									]))
							])),
						A2(
						$elm$html$Html$small,
						_List_fromArray(
							[
								A2($elm$html$Html$Attributes$attribute, 'role', 'status')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text(model._.eA)
							]))
					])),
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('mission-picker')
					]),
				A2(
					$elm$core$List$map,
					A2($author$project$MissionPicker$missionButton, model.h.dm, model.ai),
					$author$project$PatrolMission$all)),
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('briefing-tip'),
						A2($elm$html$Html$Attributes$attribute, 'aria-live', 'polite')
					]),
				_List_fromArray(
					[
						A2(
						$elm$html$Html$b,
						_List_Nil,
						_List_fromArray(
							[
								$elm$html$Html$text('YOUR FIRST ORDERS')
							])),
						A2(
						$elm$html$Html$p,
						_List_Nil,
						_List_fromArray(
							[
								$elm$html$Html$text(selectedMission.k3 + ' '),
								$elm$html$Html$text(
								'You carry ' + ($elm$core$String$fromInt($author$project$PatrolMission$startingTorpedoes) + ' torpedoes in total, with two bow tubes ready. ')),
								A2(
								$elm$html$Html$strong,
								_List_fromArray(
									[
										$elm$html$Html$Attributes$class('key-only')
									]),
								_List_fromArray(
									[
										$elm$html$Html$text(model.ag + ' pauses the patrol.')
									]))
							]))
					])),
				A2(
				$elm$html$Html$fieldset,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('patrol-conditions')
					]),
				_List_fromArray(
					[
						A2(
						$elm$html$Html$legend,
						_List_Nil,
						_List_fromArray(
							[
								$elm$html$Html$text('PATROL CONDITIONS')
							])),
						A6($author$project$MissionPicker$conditionMenu, 'Time of day', 'patrol-time', 'Patrol time of day', $author$project$MissionPicker$timeChoices, model.k0.k_, $author$project$MissionPicker$SetTime),
						A6($author$project$MissionPicker$conditionMenu, 'Weather', 'patrol-weather', 'Patrol starting weather', $author$project$MissionPicker$weatherChoices, model.k0.bK, $author$project$MissionPicker$SetWeather),
						A2(
						$elm$html$Html$label,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$class('weather-fronts')
							]),
						_List_fromArray(
							[
								A2(
								$elm$html$Html$input,
								_List_fromArray(
									[
										$elm$html$Html$Attributes$id('changing-weather'),
										$elm$html$Html$Attributes$type_('checkbox'),
										$elm$html$Html$Attributes$checked(model.k0.eO),
										$elm$html$Html$Events$onCheck($author$project$MissionPicker$SetChanging)
									]),
								_List_Nil),
								$elm$html$Html$text(' Changing weather fronts')
							])),
						A2(
						$elm$html$Html$p,
						_List_Nil,
						_List_fromArray(
							[
								$elm$html$Html$text('Day turns to night during your patrol. Fog, rain and storms can sharply reduce visibility.')
							]))
					])),
				A2(
				$elm$html$Html$map,
				$author$project$MissionPicker$ChangeDifficulty,
				A2(
					$author$project$PatrolDifficulty$view,
					A2($author$project$PatrolMission$estimatedMinutes, model.h.dm, selectedMission),
					model.h))
			]));
};
var $elm$core$String$toFloat = _String_toFloat;
var $author$project$PatrolDifficulty$update = F2(
	function (msg, model) {
		if (msg.$ === 1) {
			var _switch = msg.a;
			var on = msg.b;
			return _switch.cU(model) ? $elm$core$Maybe$Just(
				A2(_switch.ch, on, model)) : $elm$core$Maybe$Nothing;
		} else {
			var slider = msg.a;
			var raw = msg.b;
			return A2(
				$elm$core$Maybe$map,
				function (parsed) {
					return A2(
						slider.ch,
						A2($author$project$Sim$Difficulty$limit, slider.hm, parsed),
						model);
				},
				$elm$core$String$toFloat(raw));
		}
	});
var $author$project$MissionPicker$readSlot = _Platform_outgoingPort(
	'readSlot',
	function ($) {
		return $elm$json$Json$Encode$object(
			_List_fromArray(
				[
					_Utils_Tuple2(
					'id',
					$elm$json$Json$Encode$int($.dE)),
					_Utils_Tuple2(
					'revision',
					$elm$json$Json$Encode$string($.r))
				]));
	});
var $author$project$MissionPicker$saveSlot = _Platform_outgoingPort(
	'saveSlot',
	function ($) {
		return $elm$json$Json$Encode$object(
			_List_fromArray(
				[
					_Utils_Tuple2(
					'id',
					$elm$json$Json$Encode$int($.dE)),
					_Utils_Tuple2(
					'revision',
					$elm$json$Json$Encode$string($.r))
				]));
	});
var $author$project$MissionPicker$transferFile = _Platform_outgoingPort(
	'transferFile',
	function ($) {
		return $elm$json$Json$Encode$object(
			_List_fromArray(
				[
					_Utils_Tuple2(
					'id',
					$elm$json$Json$Encode$int($.dE)),
					_Utils_Tuple2(
					'setup',
					function ($) {
						return $elm$json$Json$Encode$object(
							_List_fromArray(
								[
									_Utils_Tuple2(
									'mission',
									$elm$json$Json$Encode$string($.hT)),
									_Utils_Tuple2(
									'conditions',
									function ($) {
										return $elm$json$Json$Encode$object(
											_List_fromArray(
												[
													_Utils_Tuple2(
													'weather',
													$elm$json$Json$Encode$string($.bK)),
													_Utils_Tuple2(
													'changing',
													$elm$json$Json$Encode$bool($.eO)),
													_Utils_Tuple2(
													'timeOfDay',
													$elm$json$Json$Encode$string($.k_))
												]));
									}($.k0))
								]));
					}($.d7)),
					_Utils_Tuple2(
					'action',
					$elm$json$Json$Encode$string($.hr)),
					_Utils_Tuple2(
					'revision',
					$elm$json$Json$Encode$string($.r))
				]));
	});
var $author$project$MissionPicker$patrolRequested = _Platform_outgoingPort(
	'patrolRequested',
	function ($) {
		return $elm$json$Json$Encode$object(
			_List_fromArray(
				[
					_Utils_Tuple2(
					'setup',
					function ($) {
						return $elm$json$Json$Encode$object(
							_List_fromArray(
								[
									_Utils_Tuple2(
									'mission',
									$elm$json$Json$Encode$string($.hT)),
									_Utils_Tuple2(
									'conditions',
									function ($) {
										return $elm$json$Json$Encode$object(
											_List_fromArray(
												[
													_Utils_Tuple2(
													'weather',
													$elm$json$Json$Encode$string($.bK)),
													_Utils_Tuple2(
													'changing',
													$elm$json$Json$Encode$bool($.eO)),
													_Utils_Tuple2(
													'timeOfDay',
													$elm$json$Json$Encode$string($.k_))
												]));
									}($.k0))
								]));
					}($.d7)),
					_Utils_Tuple2(
					'difficulty',
					function ($) {
						return $elm$json$Json$Encode$object(
							_List_fromArray(
								[
									_Utils_Tuple2(
									'drone',
									$elm$json$Json$Encode$bool($.ke)),
									_Utils_Tuple2(
									'damage',
									$elm$json$Json$Encode$float($.hv)),
									_Utils_Tuple2(
									'pursuit',
									$elm$json$Json$Encode$float($.h_)),
									_Utils_Tuple2(
									'detection',
									$elm$json$Json$Encode$float($.iA)),
									_Utils_Tuple2(
									'satellite',
									$elm$json$Json$Encode$bool($.iO)),
									_Utils_Tuple2(
									'airSupport',
									$elm$json$Json$Encode$bool($.iV)),
									_Utils_Tuple2(
									'longPatrol',
									$elm$json$Json$Encode$bool($.dm)),
									_Utils_Tuple2(
									'torpedoCam',
									$elm$json$Json$Encode$bool($.i8)),
									_Utils_Tuple2(
									'enemyReplay',
									$elm$json$Json$Encode$bool($.jc)),
									_Utils_Tuple2(
									'orbitCamera',
									$elm$json$Json$Encode$bool($.jf)),
									_Utils_Tuple2(
									'depthStealth',
									$elm$json$Json$Encode$float($.jk)),
									_Utils_Tuple2(
									'instantReplay',
									$elm$json$Json$Encode$bool($.jy)),
									_Utils_Tuple2(
									'pingDetection',
									$elm$json$Json$Encode$float($.jC)),
									_Utils_Tuple2(
									'showSuspicion',
									$elm$json$Json$Encode$bool($.jH)),
									_Utils_Tuple2(
									'omniscientChart',
									$elm$json$Json$Encode$bool($.jR))
								]));
					}($.h))
				]));
	});
var $author$project$MissionPicker$difficultyChanged = _Platform_outgoingPort(
	'difficultyChanged',
	function ($) {
		return $elm$json$Json$Encode$object(
			_List_fromArray(
				[
					_Utils_Tuple2(
					'drone',
					$elm$json$Json$Encode$bool($.ke)),
					_Utils_Tuple2(
					'damage',
					$elm$json$Json$Encode$float($.hv)),
					_Utils_Tuple2(
					'pursuit',
					$elm$json$Json$Encode$float($.h_)),
					_Utils_Tuple2(
					'detection',
					$elm$json$Json$Encode$float($.iA)),
					_Utils_Tuple2(
					'satellite',
					$elm$json$Json$Encode$bool($.iO)),
					_Utils_Tuple2(
					'airSupport',
					$elm$json$Json$Encode$bool($.iV)),
					_Utils_Tuple2(
					'longPatrol',
					$elm$json$Json$Encode$bool($.dm)),
					_Utils_Tuple2(
					'torpedoCam',
					$elm$json$Json$Encode$bool($.i8)),
					_Utils_Tuple2(
					'enemyReplay',
					$elm$json$Json$Encode$bool($.jc)),
					_Utils_Tuple2(
					'orbitCamera',
					$elm$json$Json$Encode$bool($.jf)),
					_Utils_Tuple2(
					'depthStealth',
					$elm$json$Json$Encode$float($.jk)),
					_Utils_Tuple2(
					'instantReplay',
					$elm$json$Json$Encode$bool($.jy)),
					_Utils_Tuple2(
					'pingDetection',
					$elm$json$Json$Encode$float($.jC)),
					_Utils_Tuple2(
					'showSuspicion',
					$elm$json$Json$Encode$bool($.jH)),
					_Utils_Tuple2(
					'omniscientChart',
					$elm$json$Json$Encode$bool($.jR))
				]));
	});
var $author$project$MissionPicker$update = F2(
	function (msg, model) {
		update:
		while (true) {
			var conditions = model.k0;
			switch (msg.$) {
				case 0:
					var mission = msg.a;
					return _Utils_Tuple2(
						_Utils_update(
							model,
							{ai: mission}),
						$elm$core$Platform$Cmd$none);
				case 1:
					return _Utils_Tuple2(
						model,
						$author$project$MissionPicker$patrolRequested(
							{
								d7: {
									hT: $author$project$PatrolMission$briefing(model.ai).dE,
									k0: conditions
								},
								h: model.h
							}));
				case 2:
					var setup = msg.a;
					var _v1 = $author$project$PatrolMission$fromId(setup.hT);
					if (!_v1.$) {
						var mission = _v1.a;
						return _Utils_Tuple2(
							_Utils_update(
								model,
								{ai: mission, k0: setup.k0}),
							$elm$core$Platform$Cmd$none);
					} else {
						return _Utils_Tuple2(model, $elm$core$Platform$Cmd$none);
					}
				case 3:
					var time = msg.a;
					return _Utils_Tuple2(
						_Utils_update(
							model,
							{
								k0: _Utils_update(
									conditions,
									{k_: time})
							}),
						$elm$core$Platform$Cmd$none);
				case 4:
					var weather = msg.a;
					return _Utils_Tuple2(
						_Utils_update(
							model,
							{
								k0: _Utils_update(
									conditions,
									{bK: weather})
							}),
						$elm$core$Platform$Cmd$none);
				case 5:
					var changing = msg.a;
					return _Utils_Tuple2(
						_Utils_update(
							model,
							{
								k0: _Utils_update(
									conditions,
									{eO: changing})
							}),
						$elm$core$Platform$Cmd$none);
				case 6:
					var change = msg.a;
					var _v2 = A2($author$project$PatrolDifficulty$update, change, model.h);
					if (!_v2.$) {
						var settings = _v2.a;
						return _Utils_Tuple2(
							_Utils_update(
								model,
								{h: settings}),
							$author$project$MissionPicker$difficultyChanged(settings));
					} else {
						return _Utils_Tuple2(model, $elm$core$Platform$Cmd$none);
					}
				case 7:
					var settings = msg.a;
					return _Utils_Tuple2(
						_Utils_update(
							model,
							{
								h: $author$project$Sim$Difficulty$decode(settings)
							}),
						$elm$core$Platform$Cmd$none);
				case 8:
					var name = msg.a;
					return _Utils_Tuple2(
						_Utils_update(
							model,
							{ag: name}),
						$elm$core$Platform$Cmd$none);
				case 9:
					var slots = msg.a;
					return _Utils_Tuple2(
						_Utils_update(
							model,
							{as: false, _: slots, L: $elm$core$Maybe$Nothing}),
						$elm$core$Platform$Cmd$none);
				case 10:
					var slot = msg.a;
					if (slot.r === '') {
						var $temp$msg = $author$project$MissionPicker$Confirm(slot),
							$temp$model = model;
						msg = $temp$msg;
						model = $temp$model;
						continue update;
					} else {
						return _Utils_Tuple2(
							_Utils_update(
								model,
								{
									L: $elm$core$Maybe$Just(slot)
								}),
							$elm$core$Platform$Cmd$none);
					}
				case 11:
					var slot = msg.a;
					return _Utils_Tuple2(
						_Utils_update(
							model,
							{as: true, L: $elm$core$Maybe$Nothing}),
						$author$project$MissionPicker$saveSlot(
							{dE: slot.dE, r: slot.r}));
				case 12:
					return _Utils_Tuple2(
						_Utils_update(
							model,
							{L: $elm$core$Maybe$Nothing}),
						$elm$core$Platform$Cmd$none);
				case 13:
					var slot = msg.a;
					return _Utils_Tuple2(
						_Utils_update(
							model,
							{as: true, L: $elm$core$Maybe$Nothing}),
						$author$project$MissionPicker$readSlot(
							{dE: slot.dE, r: slot.r}));
				default:
					var action = msg.a;
					var slot = msg.b;
					var revision = msg.c;
					return _Utils_Tuple2(
						model,
						$author$project$MissionPicker$transferFile(
							{
								dE: slot,
								d7: {
									hT: $author$project$PatrolMission$briefing(model.ai).dE,
									k0: conditions
								},
								hr: action,
								r: revision
							}));
			}
		}
	});
var $author$project$MissionPicker$Refresh = function (a) {
	return {$: 9, a: a};
};
var $author$project$MissionPicker$showSlots = _Platform_incomingPort(
	'showSlots',
	A2(
		$elm$json$Json$Decode$andThen,
		function (message) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (entries) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (canSave) {
							return $elm$json$Json$Decode$succeed(
								{cP: canSave, cV: entries, eA: message});
						},
						A2($elm$json$Json$Decode$field, 'canSave', $elm$json$Json$Decode$bool));
				},
				A2(
					$elm$json$Json$Decode$field,
					'entries',
					$elm$json$Json$Decode$list(
						A2(
							$elm$json$Json$Decode$andThen,
							function (revision) {
								return A2(
									$elm$json$Json$Decode$andThen,
									function (label) {
										return A2(
											$elm$json$Json$Decode$andThen,
											function (image) {
												return A2(
													$elm$json$Json$Decode$andThen,
													function (id) {
														return $elm$json$Json$Decode$succeed(
															{dE: id, Y: image, hg: label, r: revision});
													},
													A2($elm$json$Json$Decode$field, 'id', $elm$json$Json$Decode$int));
											},
											A2($elm$json$Json$Decode$field, 'image', $elm$json$Json$Decode$string));
									},
									A2($elm$json$Json$Decode$field, 'label', $elm$json$Json$Decode$string));
							},
							A2($elm$json$Json$Decode$field, 'revision', $elm$json$Json$Decode$string)))));
		},
		A2($elm$json$Json$Decode$field, 'message', $elm$json$Json$Decode$string)));
var $author$project$MissionPicker$BeginPatrol = {$: 1};
var $author$project$MissionPicker$SelectSetup = function (a) {
	return {$: 2, a: a};
};
var $author$project$MissionPicker$beginPatrol = _Platform_incomingPort(
	'beginPatrol',
	$elm$json$Json$Decode$null(0));
var $author$project$MissionPicker$selectSetup = _Platform_incomingPort(
	'selectSetup',
	A2(
		$elm$json$Json$Decode$andThen,
		function (conditions) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (mission) {
					return $elm$json$Json$Decode$succeed(
						{hT: mission, k0: conditions});
				},
				A2($elm$json$Json$Decode$field, 'mission', $elm$json$Json$Decode$string));
		},
		A2(
			$elm$json$Json$Decode$field,
			'conditions',
			A2(
				$elm$json$Json$Decode$andThen,
				function (timeOfDay) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (changing) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (weather) {
									return $elm$json$Json$Decode$succeed(
										{bK: weather, eO: changing, k_: timeOfDay});
								},
								A2($elm$json$Json$Decode$field, 'weather', $elm$json$Json$Decode$string));
						},
						A2($elm$json$Json$Decode$field, 'changing', $elm$json$Json$Decode$bool));
				},
				A2($elm$json$Json$Decode$field, 'timeOfDay', $elm$json$Json$Decode$string)))));
var $author$project$MissionPicker$ShowPauseKey = function (a) {
	return {$: 8, a: a};
};
var $author$project$MissionPicker$showPauseKey = _Platform_incomingPort('showPauseKey', $elm$json$Json$Decode$string);
var $author$project$MissionPicker$ShowDifficulty = function (a) {
	return {$: 7, a: a};
};
var $author$project$MissionPicker$showDifficulty = _Platform_incomingPort('showDifficulty', $elm$json$Json$Decode$value);
var $author$project$MissionPicker$main = $elm$browser$Browser$element(
	{
		j8: function (flags) {
			return _Utils_Tuple2(
				{
					as: false,
					_: {cP: false, cV: _List_Nil, eA: ''},
					L: $elm$core$Maybe$Nothing,
					ag: flags.ag,
					ai: A2(
						$elm$core$Maybe$withDefault,
						0,
						$author$project$PatrolMission$fromId(flags.ai)),
					k0: {bK: 'random', eO: true, k_: 'random'},
					h: $author$project$Sim$Difficulty$decode(flags.h)
				},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$MissionPicker$view,
		kC: $author$project$MissionPicker$update,
		lf: function (_v0) {
			return $elm$core$Platform$Sub$batch(
				_List_fromArray(
					[
						$author$project$MissionPicker$beginPatrol(
						function (_v1) {
							return $author$project$MissionPicker$BeginPatrol;
						}),
						$author$project$MissionPicker$showSlots($author$project$MissionPicker$Refresh),
						$author$project$MissionPicker$selectSetup($author$project$MissionPicker$SelectSetup),
						$author$project$MissionPicker$showDifficulty($author$project$MissionPicker$ShowDifficulty),
						$author$project$MissionPicker$showPauseKey($author$project$MissionPicker$ShowPauseKey)
					]));
		}
	});
var $author$project$DeviceProfile$keyboardHints = _Platform_outgoingPort(
	'keyboardHints',
	function ($) {
		return $elm$json$Json$Encode$object(
			_List_fromArray(
				[
					_Utils_Tuple2(
					'seen',
					$elm$json$Json$Encode$bool($.I)),
					_Utils_Tuple2(
					'visible',
					$elm$json$Json$Encode$bool($.eM))
				]));
	});
var $author$project$DeviceProfile$showsKeyboardHints = F2(
	function (touchFirst, seen) {
		return (!touchFirst) || seen;
	});
var $author$project$DeviceProfile$hints = function (model) {
	return $author$project$DeviceProfile$keyboardHints(
		{
			I: model.I,
			eM: A2($author$project$DeviceProfile$showsKeyboardHints, model.F.U, model.I)
		});
};
var $author$project$DeviceProfile$appleTouchDevice = F3(
	function (agent, platform, touches) {
		var wordAt = function (index) {
			return (0 <= index) && ((_Utils_cmp(
				index,
				$elm$core$String$length(agent)) < 0) && A2(
				$elm$core$String$contains,
				A3($elm$core$String$slice, index, index + 1, agent),
				'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_'));
		};
		var hasToken = function (token) {
			return A2(
				$elm$core$List$any,
				function (index) {
					return !(wordAt(index - 1) || wordAt(
						index + $elm$core$String$length(token)));
				},
				A2($elm$core$String$indexes, token, agent));
		};
		return A2(
			$elm$core$List$any,
			hasToken,
			_List_fromArray(
				['iPhone', 'iPad', 'iPod'])) || ((platform === 'MacIntel') && (touches > 1));
	});
var $author$project$DeviceProfile$init = function (flags) {
	var model = {
		B: false,
		I: false,
		F: {
			fm: A3($author$project$DeviceProfile$appleTouchDevice, flags.dU, flags.eU, flags.eL),
			am: flags.am,
			U: flags.U
		},
		dg: $elm$core$Maybe$Nothing
	};
	return _Utils_Tuple2(
		model,
		$author$project$DeviceProfile$hints(model));
};
var $author$project$DeviceProfile$offersInstall = function (traits) {
	return (!traits.am) && (traits.U || traits.fm);
};
var $author$project$DeviceProfile$view = function (model) {
	return A2(
		$elm$html$Html$div,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$id('install-root')
			]),
		_List_fromArray(
			[
				A2(
				$elm$html$Html$button,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('install-game'),
						$elm$html$Html$Attributes$type_('button'),
						A2($elm$html$Html$Attributes$attribute, 'aria-controls', 'install-help'),
						A2(
						$elm$html$Html$Attributes$attribute,
						'aria-expanded',
						model.B ? 'true' : 'false'),
						$elm$html$Html$Attributes$hidden(
						!$author$project$DeviceProfile$offersInstall(model.F))
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('Install game')
					])),
				A2(
				$elm$html$Html$p,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('install-help'),
						$elm$html$Html$Attributes$hidden(!model.B)
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('On iPhone or iPad, open Safari’s Share menu, choose Add to Home Screen, and enable Open as Web App. On Android, open your browser menu and choose Install app or Add to Home screen.')
					]))
			]));
};
var $author$project$DeviceProfile$updateDue = F2(
	function (previous, reading) {
		return reading.eM && (reading.hz && (reading.ed && A2(
			$elm$core$Maybe$withDefault,
			true,
			A2(
				$elm$core$Maybe$map,
				function (last) {
					return 60000 <= (reading.dG - last);
				},
				previous))));
	});
var $author$project$DeviceProfile$checkForUpdate = _Platform_outgoingPort(
	'checkForUpdate',
	function ($) {
		return $elm$json$Json$Encode$null;
	});
var $author$project$DeviceProfile$isHardwareShortcut = function (key) {
	return key.h9 && ((key.ar !== 'Unidentified') && ((key.ar !== 'Process') && function () {
		var _v0 = key.kB;
		if (!_v0.$) {
			var target = _v0.a;
			return (!target.ig) && (!A2(
				$elm$core$List$member,
				target.h6,
				_List_fromArray(
					['INPUT', 'TEXTAREA', 'SELECT'])));
		} else {
			return true;
		}
	}()));
};
var $author$project$DeviceProfile$update = F2(
	function (msg, model) {
		switch (msg.$) {
			case 0:
				var touchFirst = msg.a;
				var old = model.F;
				var traits = _Utils_update(
					old,
					{U: touchFirst});
				var next = _Utils_update(
					model,
					{
						B: model.B && $author$project$DeviceProfile$offersInstall(traits),
						F: traits
					});
				return _Utils_Tuple2(
					next,
					$author$project$DeviceProfile$hints(next));
			case 1:
				var reading = msg.a;
				return ((!model.I) && $author$project$DeviceProfile$isHardwareShortcut(reading)) ? _Utils_Tuple2(
					_Utils_update(
						model,
						{I: true}),
					$author$project$DeviceProfile$hints(
						_Utils_update(
							model,
							{I: true}))) : _Utils_Tuple2(model, $elm$core$Platform$Cmd$none);
			case 2:
				return _Utils_Tuple2(
					_Utils_update(
						model,
						{
							B: $author$project$DeviceProfile$offersInstall(model.F) && (!model.B)
						}),
					$elm$core$Platform$Cmd$none);
			case 3:
				var old = model.F;
				return _Utils_Tuple2(
					_Utils_update(
						model,
						{
							B: false,
							F: _Utils_update(
								old,
								{am: true})
						}),
					$elm$core$Platform$Cmd$none);
			default:
				var reading = msg.a;
				return A2($author$project$DeviceProfile$updateDue, model.dg, reading) ? _Utils_Tuple2(
					_Utils_update(
						model,
						{
							dg: $elm$core$Maybe$Just(reading.dG)
						}),
					$author$project$DeviceProfile$checkForUpdate(0)) : _Utils_Tuple2(model, $elm$core$Platform$Cmd$none);
		}
	});
var $author$project$DeviceProfile$Pressed = function (a) {
	return {$: 1, a: a};
};
var $author$project$DeviceProfile$Installed = {$: 3};
var $author$project$DeviceProfile$installed = _Platform_incomingPort(
	'installed',
	$elm$json$Json$Decode$null(0));
var $author$project$DeviceProfile$ToggleHelp = {$: 2};
var $author$project$DeviceProfile$TouchFirst = function (a) {
	return {$: 0, a: a};
};
var $author$project$DeviceProfile$hardwareKey = _Platform_incomingPort(
	'hardwareKey',
	A2(
		$elm$json$Json$Decode$andThen,
		function (trusted) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (target) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (key) {
							return $elm$json$Json$Decode$succeed(
								{ar: key, kB: target, h9: trusted});
						},
						A2($elm$json$Json$Decode$field, 'key', $elm$json$Json$Decode$string));
				},
				A2(
					$elm$json$Json$Decode$field,
					'target',
					$elm$json$Json$Decode$oneOf(
						_List_fromArray(
							[
								$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
								A2(
								$elm$json$Json$Decode$map,
								$elm$core$Maybe$Just,
								A2(
									$elm$json$Json$Decode$andThen,
									function (editable) {
										return A2(
											$elm$json$Json$Decode$andThen,
											function (tagName) {
												return $elm$json$Json$Decode$succeed(
													{h6: tagName, ig: editable});
											},
											A2($elm$json$Json$Decode$field, 'tagName', $elm$json$Json$Decode$string));
									},
									A2($elm$json$Json$Decode$field, 'editable', $elm$json$Json$Decode$bool)))
							]))));
		},
		A2($elm$json$Json$Decode$field, 'trusted', $elm$json$Json$Decode$bool)));
var $author$project$DeviceProfile$ObserveUpdate = function (a) {
	return {$: 4, a: a};
};
var $author$project$DeviceProfile$toggleInstallHelp = _Platform_incomingPort(
	'toggleInstallHelp',
	$elm$json$Json$Decode$null(0));
var $author$project$DeviceProfile$touchFirstChanged = _Platform_incomingPort('touchFirstChanged', $elm$json$Json$Decode$bool);
var $author$project$DeviceProfile$updateObservation = _Platform_incomingPort(
	'updateObservation',
	A2(
		$elm$json$Json$Decode$andThen,
		function (visible) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (online) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (active) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (now) {
									return $elm$json$Json$Decode$succeed(
										{dG: now, ed: active, hz: online, eM: visible});
								},
								A2($elm$json$Json$Decode$field, 'now', $elm$json$Json$Decode$float));
						},
						A2($elm$json$Json$Decode$field, 'active', $elm$json$Json$Decode$bool));
				},
				A2($elm$json$Json$Decode$field, 'online', $elm$json$Json$Decode$bool));
		},
		A2($elm$json$Json$Decode$field, 'visible', $elm$json$Json$Decode$bool)));
var $author$project$DeviceProfile$main = $elm$browser$Browser$element(
	{
		j8: $author$project$DeviceProfile$init,
		kb: $author$project$DeviceProfile$view,
		kC: $author$project$DeviceProfile$update,
		lf: function (_v0) {
			return $elm$core$Platform$Sub$batch(
				_List_fromArray(
					[
						$author$project$DeviceProfile$touchFirstChanged($author$project$DeviceProfile$TouchFirst),
						$author$project$DeviceProfile$hardwareKey($author$project$DeviceProfile$Pressed),
						$author$project$DeviceProfile$toggleInstallHelp(
						function (_v1) {
							return $author$project$DeviceProfile$ToggleHelp;
						}),
						$author$project$DeviceProfile$installed(
						function (_v2) {
							return $author$project$DeviceProfile$Installed;
						}),
						$author$project$DeviceProfile$updateObservation($author$project$DeviceProfile$ObserveUpdate)
					]));
		}
	});
var $author$project$CurrentPatrol$Read = function (a) {
	return {$: 0, a: a};
};
var $author$project$CurrentPatrol$Give = function (a) {
	return {$: 1, a: a};
};
var $elm$html$Html$Attributes$title = $elm$html$Html$Attributes$stringProperty('title');
var $author$project$CurrentPatrol$Display = F5(
	function (shown, mission, seed, status, resumable) {
		return {dO: seed, ax: shown, et: status, hT: mission, iM: resumable};
	});
var $author$project$CurrentPatrol$describe = function (reading) {
	var _v0 = reading.hD;
	if (_v0.$ === 1) {
		return A5($author$project$CurrentPatrol$Display, false, '', '', reading.et, false);
	} else {
		var patrol = _v0.a;
		var name = A2(
			$elm$core$Maybe$withDefault,
			'Unknown mission',
			A2(
				$elm$core$Maybe$map,
				A2(
					$elm$core$Basics$composeR,
					$author$project$PatrolMission$briefing,
					function ($) {
						return $.cn;
					}),
				$author$project$PatrolMission$fromId(patrol.hc.hT)));
		return A5(
			$author$project$CurrentPatrol$Display,
			true,
			'Captain ' + (patrol.kF + (' · ' + name)),
			$elm$core$String$fromInt(patrol.hc.dO),
			reading.et,
			patrol.et === 'patrol');
	}
};
var $author$project$CurrentPatrol$view = function (model) {
	var r = $author$project$CurrentPatrol$describe(model);
	return A2(
		$elm$html$Html$section,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$id('current-patrol'),
				$elm$html$Html$Attributes$hidden(!r.ax),
				A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Current patrol')
			]),
		_List_fromArray(
			[
				A2(
				$elm$html$Html$span,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('eyebrow')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('CURRENT PATROL')
					])),
				A2(
				$elm$html$Html$b,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('current-mission')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text(r.hT)
					])),
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('seed-actions')
					]),
				_List_fromArray(
					[
						A2(
						$elm$html$Html$button,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$type_('button'),
								$elm$html$Html$Attributes$id('current-seed'),
								$elm$html$Html$Attributes$title('Copy current patrol seed'),
								A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Copy patrol seed ' + r.dO),
								$elm$html$Html$Events$onClick(
								$author$project$CurrentPatrol$Give('copy'))
							]),
						_List_fromArray(
							[
								$elm$html$Html$text('Seed ' + r.dO)
							])),
						A2(
						$elm$html$Html$button,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$type_('button'),
								$elm$html$Html$Attributes$id('reuse-patrol'),
								$elm$html$Html$Events$onClick(
								$author$project$CurrentPatrol$Give('reuse'))
							]),
						_List_fromArray(
							[
								$elm$html$Html$text('Use this setup')
							]))
					])),
				A2(
				$elm$html$Html$button,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('resume'),
						$elm$html$Html$Attributes$class('resume-button'),
						$elm$html$Html$Attributes$classList(
						_List_fromArray(
							[
								_Utils_Tuple2('hidden', !r.iM)
							])),
						$elm$html$Html$Events$onClick(
						$author$project$CurrentPatrol$Give('resume'))
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('CONTINUE SAVED PATROL')
					])),
				A2(
				$elm$html$Html$small,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('current-seed-status'),
						A2($elm$html$Html$Attributes$attribute, 'role', 'status')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text(r.et)
					]))
			]));
};
var $author$project$CurrentPatrol$Setup = F3(
	function (mission, seed, conditions) {
		return {dO: seed, hT: mission, k0: conditions};
	});
var $author$project$CurrentPatrol$Conditions = F3(
	function (timeOfDay, weather, changing) {
		return {bK: weather, eO: changing, k_: timeOfDay};
	});
var $author$project$CurrentPatrol$setup = function (facts) {
	var startsAt = function (id) {
		return A2(
			$elm$core$Maybe$withDefault,
			false,
			A2(
				$elm$core$Maybe$map,
				function (entry) {
					return _Utils_eq(entry.gW, facts.iP);
				},
				$author$project$Sim$Environment$timeHours(id)));
	};
	var timeOfDay = A2(
		$elm$core$Maybe$withDefault,
		'random',
		$elm$core$List$head(
			A2($elm$core$List$filter, startsAt, $author$project$Sim$Environment$timeIds)));
	return A3(
		$author$project$CurrentPatrol$Setup,
		facts.hT,
		facts.dO,
		A3($author$project$CurrentPatrol$Conditions, timeOfDay, facts.ju, facts.eO));
};
var $author$project$CurrentPatrol$currentPatrolOrder = _Platform_outgoingPort('currentPatrolOrder', $elm$json$Json$Encode$string);
var $author$project$CurrentPatrol$currentPatrolReuse = _Platform_outgoingPort(
	'currentPatrolReuse',
	function ($) {
		return $elm$json$Json$Encode$object(
			_List_fromArray(
				[
					_Utils_Tuple2(
					'seed',
					$elm$json$Json$Encode$int($.dO)),
					_Utils_Tuple2(
					'mission',
					$elm$json$Json$Encode$string($.hT)),
					_Utils_Tuple2(
					'conditions',
					function ($) {
						return $elm$json$Json$Encode$object(
							_List_fromArray(
								[
									_Utils_Tuple2(
									'weather',
									$elm$json$Json$Encode$string($.bK)),
									_Utils_Tuple2(
									'changing',
									$elm$json$Json$Encode$bool($.eO)),
									_Utils_Tuple2(
									'timeOfDay',
									$elm$json$Json$Encode$string($.k_))
								]));
					}($.k0))
				]));
	});
var $author$project$CurrentPatrol$update = F2(
	function (msg, model) {
		if (!msg.$) {
			var r = msg.a;
			return _Utils_Tuple2(r, $elm$core$Platform$Cmd$none);
		} else {
			if (msg.a === 'reuse') {
				return _Utils_Tuple2(
					model,
					A2(
						$elm$core$Maybe$withDefault,
						$elm$core$Platform$Cmd$none,
						A2(
							$elm$core$Maybe$map,
							A2(
								$elm$core$Basics$composeR,
								function ($) {
									return $.hc;
								},
								A2($elm$core$Basics$composeR, $author$project$CurrentPatrol$setup, $author$project$CurrentPatrol$currentPatrolReuse)),
							model.hD)));
			} else {
				var kind = msg.a;
				return _Utils_Tuple2(
					model,
					$author$project$CurrentPatrol$currentPatrolOrder(kind));
			}
		}
	});
var $author$project$CurrentPatrol$currentPatrolReading = _Platform_incomingPort(
	'currentPatrolReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (status) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (patrol) {
					return $elm$json$Json$Decode$succeed(
						{hD: patrol, et: status});
				},
				A2(
					$elm$json$Json$Decode$field,
					'patrol',
					$elm$json$Json$Decode$oneOf(
						_List_fromArray(
							[
								$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
								A2(
								$elm$json$Json$Decode$map,
								$elm$core$Maybe$Just,
								A2(
									$elm$json$Json$Decode$andThen,
									function (captain) {
										return A2(
											$elm$json$Json$Decode$andThen,
											function (status) {
												return A2(
													$elm$json$Json$Decode$andThen,
													function (facts) {
														return $elm$json$Json$Decode$succeed(
															{hc: facts, et: status, kF: captain});
													},
													A2(
														$elm$json$Json$Decode$field,
														'facts',
														A2(
															$elm$json$Json$Decode$andThen,
															function (startWeather) {
																return A2(
																	$elm$json$Json$Decode$andThen,
																	function (startHour) {
																		return A2(
																			$elm$json$Json$Decode$andThen,
																			function (changing) {
																				return A2(
																					$elm$json$Json$Decode$andThen,
																					function (mission) {
																						return A2(
																							$elm$json$Json$Decode$andThen,
																							function (seed) {
																								return $elm$json$Json$Decode$succeed(
																									{dO: seed, hT: mission, eO: changing, iP: startHour, ju: startWeather});
																							},
																							A2($elm$json$Json$Decode$field, 'seed', $elm$json$Json$Decode$int));
																					},
																					A2($elm$json$Json$Decode$field, 'mission', $elm$json$Json$Decode$string));
																			},
																			A2($elm$json$Json$Decode$field, 'changing', $elm$json$Json$Decode$bool));
																	},
																	A2($elm$json$Json$Decode$field, 'startHour', $elm$json$Json$Decode$float));
															},
															A2($elm$json$Json$Decode$field, 'startWeather', $elm$json$Json$Decode$string))));
											},
											A2($elm$json$Json$Decode$field, 'status', $elm$json$Json$Decode$string));
									},
									A2($elm$json$Json$Decode$field, 'captain', $elm$json$Json$Decode$string)))
							]))));
		},
		A2($elm$json$Json$Decode$field, 'status', $elm$json$Json$Decode$string)));
var $author$project$CurrentPatrol$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2(
				{hD: $elm$core$Maybe$Nothing, et: ''},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$CurrentPatrol$view,
		kC: $author$project$CurrentPatrol$update,
		lf: function (_v1) {
			return $author$project$CurrentPatrol$currentPatrolReading($author$project$CurrentPatrol$Read);
		}
	});
var $author$project$ContactsPanel$Read = function (a) {
	return {$: 0, a: a};
};
var $elm$html$Html$br = _VirtualDom_node('br');
var $author$project$ContactsPanel$Select = function (a) {
	return {$: 1, a: a};
};
var $author$project$ContactsPanel$row = function (c) {
	return _Utils_Tuple2(
		c.dE,
		A2(
			$elm$html$Html$button,
			_List_fromArray(
				[
					$elm$html$Html$Attributes$class('contact-row'),
					$elm$html$Html$Attributes$classList(
					_List_fromArray(
						[
							_Utils_Tuple2('active', c.ai)
						])),
					A2($elm$html$Html$Attributes$attribute, 'data-contact', c.dE),
					A2(
					$elm$html$Html$Attributes$attribute,
					'aria-pressed',
					c.ai ? 'true' : 'false'),
					$elm$html$Html$Events$onClick(
					$author$project$ContactsPanel$Select(c.dE))
				]),
			_List_fromArray(
				[
					A2(
					$elm$html$Html$span,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$class('contact-icon')
						]),
					_List_fromArray(
						[
							$elm$html$Html$text(c.dK)
						])),
					A2(
					$elm$html$Html$span,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$class('contact-summary')
						]),
					_List_fromArray(
						[
							A2(
							$elm$html$Html$strong,
							_List_Nil,
							_List_fromArray(
								[
									$elm$html$Html$text(c.eb)
								])),
							A2(
							$elm$html$Html$small,
							_List_Nil,
							_List_fromArray(
								[
									$elm$html$Html$text(c.aB)
								]))
						])),
					A2(
					$elm$html$Html$span,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$class('contact-bearing')
						]),
					_List_fromArray(
						[
							$elm$html$Html$text(c.kE)
						]))
				])));
};
var $elm$virtual_dom$VirtualDom$keyedNode = function (tag) {
	return _VirtualDom_keyedNode(
		_VirtualDom_noScript(tag));
};
var $elm$html$Html$Keyed$node = $elm$virtual_dom$VirtualDom$keyedNode;
var $elm$core$List$isEmpty = function (xs) {
	if (!xs.b) {
		return true;
	} else {
		return false;
	}
};
var $author$project$ContactsPanel$view = function (model) {
	var r = A2(
		$elm$core$Maybe$withDefault,
		{cr: '00', aI: _List_Nil, hO: 0, y: _List_Nil},
		model.O);
	return A2(
		$elm$html$Html$section,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$class('contacts-panel')
			]),
		_List_fromArray(
			[
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('section-heading')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('CONTACTS '),
						A2(
						$elm$html$Html$span,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('contacts-count')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text(r.cr)
							]))
					])),
				$elm$core$List$isEmpty(r.y) ? A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('contacts')
					]),
				_List_fromArray(
					[
						A2(
						$elm$html$Html$div,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$class('empty-contacts')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text('Listening to the dark.'),
								A2($elm$html$Html$br, _List_Nil, _List_Nil),
								$elm$html$Html$text('Contacts will appear as you hear them.')
							]))
					])) : A3(
				$elm$html$Html$Keyed$node,
				'div',
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('contacts')
					]),
				A2($elm$core$List$map, $author$project$ContactsPanel$row, r.y)),
				A3(
				$elm$html$Html$Keyed$node,
				'div',
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('torpedo-tracks')
					]),
				A2(
					$elm$core$List$map,
					function (t) {
						return _Utils_Tuple2(
							t.dE,
							A2(
								$elm$html$Html$div,
								_List_Nil,
								_List_fromArray(
									[
										$elm$html$Html$text(t.av)
									])));
					},
					r.aI))
			]));
};
var $author$project$ContactsPanel$choosing = F2(
	function (chosen, reading) {
		return _Utils_update(
			reading,
			{
				y: A2(
					$elm$core$List$map,
					function (c) {
						return _Utils_update(
							c,
							{
								ai: _Utils_eq(c.dE, chosen)
							});
					},
					reading.y)
			});
	});
var $author$project$ContactsPanel$describeTrack = F2(
	function (time, t) {
		return {
			dE: $elm$core$String$fromFloat(t.dE),
			av: 'T' + ($elm$core$String$fromFloat(t.dE) + (' · Torpedo · ' + ($elm$core$String$fromInt(
				$elm$core$Basics$round(t.$8)) + (' m range · ' + ($elm$core$String$fromFloat(t.kd) + (' m depth · ' + ($elm$core$String$fromFloat(t.ko) + (' kn · ' + (A2(
				$elm$core$Maybe$withDefault,
				'Ping again for course',
				A2(
					$elm$core$Maybe$map,
					function (n) {
						return $author$project$UiText$compass(n) + '° true';
					},
					t.ej)) + (((time - t.hQ) > 8) ? ' · Last heard' : ''))))))))))
		};
	});
var $author$project$ContactsPanel$contactMark = function (c) {
	if (c.fx) {
		var _v0 = c.dL;
		switch (_v0) {
			case 'escort':
				return '⌁';
			case 'fishing':
				return '△';
			case 'sailboat':
				return '△';
			default:
				return '◇';
		}
	} else {
		if (c.dL === 'sub') {
			return '◆';
		} else {
			return '◌';
		}
	}
};
var $author$project$ContactsPanel$nonLampDetail = F2(
	function (r, c) {
		return _Utils_eq(
			r.je,
			$elm$core$Maybe$Just(c.dE)) ? 'POSSIBLE SUB · LAMP + PASSIVE' : ((!$elm$core$String$isEmpty(c.fF)) ? c.fF : ((c.dL === 'sub') ? 'SUBMARINE' : 'UNCLASSIFIED'));
	});
var $author$project$ContactsPanel$contactDetail = F2(
	function (r, c) {
		var _v0 = c.gK;
		if (!_v0.$) {
			var fix = _v0.a;
			return (fix.kA === 'lamp') ? ('LAMP FIX · ' + ($elm$core$String$fromInt(
				$elm$core$Basics$round(r.bi - fix.bi)) + ' s old')) : A2($author$project$ContactsPanel$nonLampDetail, r, c);
		} else {
			return A2($author$project$ContactsPanel$nonLampDetail, r, c);
		}
	});
var $author$project$ContactsPanel$describeContact = F2(
	function (r, c) {
		return {
			dE: c.dE,
			dK: $author$project$ContactsPanel$contactMark(c),
			eb: function () {
				var _v0 = _Utils_Tuple2(c.fx, c.cn);
				if (_v0.a && (!_v0.b.$)) {
					var _v1 = _v0.b;
					var name = _v1.a;
					return c.hg + (' · ' + name);
				} else {
					return c.hg;
				}
			}(),
			aB: A2($author$project$ContactsPanel$contactDetail, r, c) + (' · ' + A2(
				$elm$core$Maybe$withDefault,
				'RANGE ?',
				A2(
					$elm$core$Maybe$map,
					function (n) {
						return A2($author$project$Sim$Text$toFixed, 1, n / 1000) + ' KM';
					},
					c.hm))),
			kE: $author$project$UiText$compass(
				$author$project$UiText$wrapHeading(c.kE - r.kI)) + '° R',
			ai: _Utils_eq(
				r.ai,
				$elm$core$Maybe$Just(c.dE))
		};
	});
var $author$project$ContactsPanel$describe = function (r) {
	return {
		cr: A3(
			$elm$core$String$padLeft,
			2,
			'0',
			$elm$core$String$fromInt(
				$elm$core$List$length(r.y))),
		aI: A2(
			$elm$core$List$map,
			$author$project$ContactsPanel$describeTrack(r.bi),
			r.aI),
		hO: r.hO,
		y: A2(
			$elm$core$List$map,
			$author$project$ContactsPanel$describeContact(r),
			r.y)
	};
};
var $author$project$ContactsPanel$contactOrder = _Platform_outgoingPort(
	'contactOrder',
	function ($) {
		return $elm$json$Json$Encode$object(
			_List_fromArray(
				[
					_Utils_Tuple2(
					'id',
					$elm$json$Json$Encode$string($.dE)),
					_Utils_Tuple2(
					'seq',
					$elm$json$Json$Encode$int($.p))
				]));
	});
var $author$project$ContactsPanel$acceptReading = F2(
	function (reading, model) {
		var _v0 = model.bH;
		if (!_v0.$) {
			var chosen = _v0.a;
			return (_Utils_cmp(reading.hO, model.p) > -1) ? _Utils_Tuple2(
				_Utils_update(
					model,
					{
						bH: $elm$core$Maybe$Nothing,
						O: $elm$core$Maybe$Just(reading)
					}),
				$elm$core$Platform$Cmd$none) : _Utils_Tuple2(
				_Utils_update(
					model,
					{
						O: $elm$core$Maybe$Just(
							A2($author$project$ContactsPanel$choosing, chosen, reading))
					}),
				$elm$core$Platform$Cmd$none);
		} else {
			return _Utils_Tuple2(
				_Utils_update(
					model,
					{
						O: $elm$core$Maybe$Just(reading)
					}),
				$elm$core$Platform$Cmd$none);
		}
	});
var $author$project$ContactsPanel$update = F2(
	function (msg, model) {
		if (!msg.$) {
			var r = msg.a;
			return A2(
				$author$project$ContactsPanel$acceptReading,
				$author$project$ContactsPanel$describe(r),
				model);
		} else {
			var chosen = msg.a;
			return _Utils_Tuple2(
				_Utils_update(
					model,
					{
						p: model.p + 1,
						bH: $elm$core$Maybe$Just(chosen),
						O: A2(
							$elm$core$Maybe$map,
							$author$project$ContactsPanel$choosing(chosen),
							model.O)
					}),
				$author$project$ContactsPanel$contactOrder(
					{dE: chosen, p: model.p + 1}));
		}
	});
var $author$project$ContactsPanel$contactsReading = _Platform_incomingPort(
	'contactsReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (lampContact) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (selected) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (contacts) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (heading) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (handled) {
											return A2(
												$elm$json$Json$Decode$andThen,
												function (tracks) {
													return A2(
														$elm$json$Json$Decode$andThen,
														function (time) {
															return $elm$json$Json$Decode$succeed(
																{bi: time, aI: tracks, hO: handled, kI: heading, y: contacts, ai: selected, je: lampContact});
														},
														A2($elm$json$Json$Decode$field, 'time', $elm$json$Json$Decode$float));
												},
												A2(
													$elm$json$Json$Decode$field,
													'tracks',
													$elm$json$Json$Decode$list(
														A2(
															$elm$json$Json$Decode$andThen,
															function (distance) {
																return A2(
																	$elm$json$Json$Decode$andThen,
																	function (heardAt) {
																		return A2(
																			$elm$json$Json$Decode$andThen,
																			function (course) {
																				return A2(
																					$elm$json$Json$Decode$andThen,
																					function (speed) {
																						return A2(
																							$elm$json$Json$Decode$andThen,
																							function (depth) {
																								return A2(
																									$elm$json$Json$Decode$andThen,
																									function (id) {
																										return $elm$json$Json$Decode$succeed(
																											{dE: id, kd: depth, ko: speed, ej: course, hQ: heardAt, $8: distance});
																									},
																									A2($elm$json$Json$Decode$field, 'id', $elm$json$Json$Decode$float));
																							},
																							A2($elm$json$Json$Decode$field, 'depth', $elm$json$Json$Decode$float));
																					},
																					A2($elm$json$Json$Decode$field, 'speed', $elm$json$Json$Decode$float));
																			},
																			A2(
																				$elm$json$Json$Decode$field,
																				'course',
																				$elm$json$Json$Decode$oneOf(
																					_List_fromArray(
																						[
																							$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
																							A2($elm$json$Json$Decode$map, $elm$core$Maybe$Just, $elm$json$Json$Decode$float)
																						]))));
																	},
																	A2($elm$json$Json$Decode$field, 'heardAt', $elm$json$Json$Decode$float));
															},
															A2($elm$json$Json$Decode$field, 'distance', $elm$json$Json$Decode$float)))));
										},
										A2($elm$json$Json$Decode$field, 'handled', $elm$json$Json$Decode$int));
								},
								A2($elm$json$Json$Decode$field, 'heading', $elm$json$Json$Decode$float));
						},
						A2(
							$elm$json$Json$Decode$field,
							'contacts',
							$elm$json$Json$Decode$list(
								A2(
									$elm$json$Json$Decode$andThen,
									function (affiliation) {
										return A2(
											$elm$json$Json$Decode$andThen,
											function (identified) {
												return A2(
													$elm$json$Json$Decode$andThen,
													function (bearing) {
														return A2(
															$elm$json$Json$Decode$andThen,
															function (range) {
																return A2(
																	$elm$json$Json$Decode$andThen,
																	function (label) {
																		return A2(
																			$elm$json$Json$Decode$andThen,
																			function (name) {
																				return A2(
																					$elm$json$Json$Decode$andThen,
																					function (kind) {
																						return A2(
																							$elm$json$Json$Decode$andThen,
																							function (fix) {
																								return A2(
																									$elm$json$Json$Decode$andThen,
																									function (id) {
																										return $elm$json$Json$Decode$succeed(
																											{dE: id, gK: fix, dL: kind, cn: name, hg: label, hm: range, kE: bearing, fx: identified, fF: affiliation});
																									},
																									A2($elm$json$Json$Decode$field, 'id', $elm$json$Json$Decode$string));
																							},
																							A2(
																								$elm$json$Json$Decode$field,
																								'fix',
																								$elm$json$Json$Decode$oneOf(
																									_List_fromArray(
																										[
																											$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
																											A2(
																											$elm$json$Json$Decode$map,
																											$elm$core$Maybe$Just,
																											A2(
																												$elm$json$Json$Decode$andThen,
																												function (source) {
																													return A2(
																														$elm$json$Json$Decode$andThen,
																														function (time) {
																															return $elm$json$Json$Decode$succeed(
																																{bi: time, kA: source});
																														},
																														A2($elm$json$Json$Decode$field, 'time', $elm$json$Json$Decode$float));
																												},
																												A2($elm$json$Json$Decode$field, 'source', $elm$json$Json$Decode$string)))
																										]))));
																					},
																					A2($elm$json$Json$Decode$field, 'kind', $elm$json$Json$Decode$string));
																			},
																			A2(
																				$elm$json$Json$Decode$field,
																				'name',
																				$elm$json$Json$Decode$oneOf(
																					_List_fromArray(
																						[
																							$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
																							A2($elm$json$Json$Decode$map, $elm$core$Maybe$Just, $elm$json$Json$Decode$string)
																						]))));
																	},
																	A2($elm$json$Json$Decode$field, 'label', $elm$json$Json$Decode$string));
															},
															A2(
																$elm$json$Json$Decode$field,
																'range',
																$elm$json$Json$Decode$oneOf(
																	_List_fromArray(
																		[
																			$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
																			A2($elm$json$Json$Decode$map, $elm$core$Maybe$Just, $elm$json$Json$Decode$float)
																		]))));
													},
													A2($elm$json$Json$Decode$field, 'bearing', $elm$json$Json$Decode$float));
											},
											A2($elm$json$Json$Decode$field, 'identified', $elm$json$Json$Decode$bool));
									},
									A2($elm$json$Json$Decode$field, 'affiliation', $elm$json$Json$Decode$string)))));
				},
				A2(
					$elm$json$Json$Decode$field,
					'selected',
					$elm$json$Json$Decode$oneOf(
						_List_fromArray(
							[
								$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
								A2($elm$json$Json$Decode$map, $elm$core$Maybe$Just, $elm$json$Json$Decode$string)
							]))));
		},
		A2(
			$elm$json$Json$Decode$field,
			'lampContact',
			$elm$json$Json$Decode$oneOf(
				_List_fromArray(
					[
						$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
						A2($elm$json$Json$Decode$map, $elm$core$Maybe$Just, $elm$json$Json$Decode$string)
					])))));
var $author$project$ContactsPanel$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2(
				{p: 0, bH: $elm$core$Maybe$Nothing, O: $elm$core$Maybe$Nothing},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$ContactsPanel$view,
		kC: $author$project$ContactsPanel$update,
		lf: function (_v1) {
			return $author$project$ContactsPanel$contactsReading($author$project$ContactsPanel$Read);
		}
	});
var $author$project$BoatCondition$Read = function (a) {
	return {$: 0, a: a};
};
var $author$project$BoatCondition$field = F2(
	function (get, fallback) {
		return A2(
			$elm$core$Basics$composeR,
			$elm$core$Maybe$map(get),
			$elm$core$Maybe$withDefault(fallback));
	});
var $author$project$BoatCondition$Nominal = 7;
var $author$project$BoatCondition$Flooding = 3;
var $author$project$BoatCondition$FuelFire = 0;
var $author$project$BoatCondition$FuelLeak = 1;
var $author$project$BoatCondition$Repairing = 2;
var $author$project$BoatCondition$SubsystemDamage = 6;
var $author$project$BoatCondition$OuterHullDamaged = 5;
var $author$project$BoatCondition$PressureHullDamaged = 4;
var $author$project$BoatCondition$status = function (r) {
	return r.bO ? 0 : (r.bP ? 1 : ((r.aH > 0) ? 2 : ((r.d0 > 0) ? 3 : ((r.gX < 99.9) ? 4 : ((r.aW < 99.9) ? 5 : (A2(
		$elm$core$List$any,
		function (v) {
			return v < 100;
		},
		r.cc) ? 6 : 7))))));
};
var $author$project$BoatCondition$barStyle = function (r) {
	return _List_fromArray(
		[
			A2(
			$elm$html$Html$Attributes$style,
			'width',
			$elm$core$String$fromFloat(r.gX) + '%'),
			A2(
			$elm$html$Html$Attributes$style,
			'background',
			(r.gX < 45) ? 'var(--red)' : 'var(--green)')
		]);
};
var $author$project$BoatCondition$buoyancy = function (r) {
	return 'BALLAST ' + (((r.aJ > 0) ? 'FLOODING' : 'BLOWING') + (' ' + (r.fG + ('% · VERTICAL ' + (r.f1 + (' M/S · ' + (r.eF + (' RPM' + ((r.bV > 0.05) ? ' · CAVITATING' : '')))))))));
};
var $elm$core$List$singleton = function (value) {
	return _List_fromArray(
		[value]);
};
var $author$project$BoatCondition$statusText = F2(
	function (r, s) {
		switch (s) {
			case 0:
				return 'FUEL FIRE';
			case 1:
				return 'FUEL TANK LEAK';
			case 2:
				return 'DAMAGE CONTROL WORKING';
			case 3:
				return 'FLOODING · ' + (r.e9 + (' T/MIN · ' + (r.fj + ' T ABOARD')));
			case 4:
				return 'PRESSURE HULL DAMAGED';
			case 5:
				return 'OUTER HULL DAMAGED';
			case 6:
				return 'SUBSYSTEM DAMAGE';
			default:
				return 'ALL SYSTEMS NOMINAL';
		}
	});
var $author$project$BoatCondition$Alarm = 0;
var $author$project$BoatCondition$Clear = 2;
var $author$project$BoatCondition$Caution = 1;
var $author$project$BoatCondition$severity = F2(
	function (r, s) {
		switch (s) {
			case 0:
				return 0;
			case 1:
				return 0;
			case 3:
				return 0;
			case 4:
				return 0;
			case 5:
				return 1;
			case 6:
				return 1;
			case 7:
				return 2;
			default:
				var underlying = _Utils_update(
					r,
					{aH: 0});
				var _v1 = A2(
					$author$project$BoatCondition$severity,
					underlying,
					$author$project$BoatCondition$status(underlying));
				if (_v1 === 2) {
					return 1;
				} else {
					var worst = _v1;
					return worst;
				}
		}
	});
var $author$project$BoatCondition$severityColor = function (s) {
	switch (s) {
		case 0:
			return 'var(--red)';
		case 1:
			return 'var(--gold)';
		default:
			return 'var(--green)';
	}
};
var $author$project$BoatCondition$statusColor = function (r) {
	return $author$project$BoatCondition$severityColor(
		A2(
			$author$project$BoatCondition$severity,
			r,
			$author$project$BoatCondition$status(r)));
};
var $author$project$BoatCondition$subsystemRow = function (sub) {
	return A2(
		$elm$html$Html$div,
		_List_Nil,
		_List_fromArray(
			[
				A2(
				$elm$html$Html$span,
				_List_Nil,
				_List_fromArray(
					[
						$elm$html$Html$text(sub.cn)
					])),
				A2(
				$elm$html$Html$b,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class(
						(sub.iz < 60) ? 'damaged' : '')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text(sub.hg)
					]))
			]));
};
var $author$project$BoatCondition$OrderDamageControl = {$: 1};
var $author$project$BoatCondition$view = function (reading) {
	return A2(
		$elm$html$Html$div,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$class('boat-condition')
			]),
		_List_fromArray(
			[
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('hull-title')
					]),
				_List_fromArray(
					[
						A2(
						$elm$html$Html$span,
						_List_Nil,
						_List_fromArray(
							[
								$elm$html$Html$text('PRESSURE HULL')
							])),
						A2(
						$elm$html$Html$b,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('hull-value')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text(
								A3(
									$author$project$BoatCondition$field,
									function ($) {
										return $.eS;
									},
									'100',
									reading)),
								A2(
								$elm$html$Html$span,
								_List_Nil,
								_List_fromArray(
									[
										$elm$html$Html$text('%')
									]))
							]))
					])),
				A2(
				$elm$html$Html$p,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('hull-limits')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text(
						A3(
							$author$project$BoatCondition$field,
							function ($) {
								return $.fv;
							},
							'',
							reading))
					])),
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('bar hull-bar')
					]),
				_List_fromArray(
					[
						A2(
						$elm$html$Html$i,
						A2(
							$elm$core$List$cons,
							$elm$html$Html$Attributes$id('hull-bar'),
							A2(
								$elm$core$Maybe$withDefault,
								_List_Nil,
								A2($elm$core$Maybe$map, $author$project$BoatCondition$barStyle, reading))),
						_List_Nil)
					])),
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('systems')
					]),
				_List_fromArray(
					[
						function () {
						if (!reading.$) {
							var r = reading.a;
							return A2(
								$elm$html$Html$span,
								_List_fromArray(
									[
										$elm$html$Html$Attributes$id('system-status'),
										A2(
										$elm$html$Html$Attributes$style,
										'color',
										$author$project$BoatCondition$statusColor(r))
									]),
								_List_fromArray(
									[
										A2($elm$html$Html$i, _List_Nil, _List_Nil),
										$elm$html$Html$text(
										' ' + A2(
											$author$project$BoatCondition$statusText,
											r,
											$author$project$BoatCondition$status(r)))
									]));
						} else {
							return A2(
								$elm$html$Html$span,
								_List_fromArray(
									[
										$elm$html$Html$Attributes$id('system-status')
									]),
								_List_fromArray(
									[
										A2($elm$html$Html$i, _List_Nil, _List_Nil),
										$elm$html$Html$text(' ALL SYSTEMS NOMINAL')
									]));
						}
					}(),
						A2(
						$elm$html$Html$button,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('repair'),
								$elm$html$Html$Attributes$title('Seal leaks, reinforce pressure bulkheads and pump bilge water using battery power'),
								$elm$html$Html$Attributes$disabled(
								!A2(
									$elm$core$Maybe$withDefault,
									true,
									A2(
										$elm$core$Maybe$map,
										function ($) {
											return $.b8;
										},
										reading))),
								$elm$html$Html$Events$onClick($author$project$BoatCondition$OrderDamageControl)
							]),
						_List_fromArray(
							[
								$elm$html$Html$text('DAMAGE CONTROL')
							]))
					])),
				A2(
				$elm$html$Html$details,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('system-detail')
					]),
				_List_fromArray(
					[
						A2(
						$elm$html$Html$summary,
						_List_Nil,
						_List_fromArray(
							[
								$elm$html$Html$text('SUBSYSTEM CONDITION')
							])),
						A2(
						$elm$html$Html$div,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('subsystems')
							]),
						A2(
							$elm$core$Maybe$withDefault,
							_List_Nil,
							A2(
								$elm$core$Maybe$map,
								A2(
									$elm$core$Basics$composeR,
									function ($) {
										return $.bZ;
									},
									$elm$core$List$map($author$project$BoatCondition$subsystemRow)),
								reading))),
						A2(
						$elm$html$Html$p,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('buoyancy-readout')
							]),
						A2(
							$elm$core$Maybe$withDefault,
							_List_Nil,
							A2(
								$elm$core$Maybe$map,
								A2(
									$elm$core$Basics$composeR,
									$author$project$BoatCondition$buoyancy,
									A2($elm$core$Basics$composeR, $elm$html$Html$text, $elm$core$List$singleton)),
								reading)))
					]))
			]));
};
var $author$project$BoatCondition$describe = function (r) {
	var floodFigure = function (figure) {
		return (r.d0 > 0) ? A2($author$project$Sim$Text$toFixed, 1, figure) : '';
	};
	return {
		gX: r.gX,
		d0: r.d0,
		aH: r.aH,
		aJ: r.aJ,
		eF: A2($author$project$Sim$Text$toFixed, 0, r.gP),
		bO: r.bO,
		bP: r.bP,
		eS: $elm$core$String$fromInt(
			$elm$core$Basics$round(r.gX)),
		e9: floodFigure(r.d0),
		aW: r.aW,
		fj: floodFigure(r.hq),
		bV: r.bV,
		fv: 'Outer hull ' + ($elm$core$String$fromInt(
			$elm$core$Basics$floor(r.aW)) + ('% · Pressure hull ' + (r.iE + (' · Depth limit ' + ($elm$core$String$fromFloat(r.cs) + ' m'))))),
		bZ: r.bZ,
		fG: A2(
			$author$project$Sim$Text$toFixed,
			0,
			$elm$core$Basics$abs(r.aJ * 100)),
		f1: A2($author$project$Sim$Text$toFixed, 2, r.db),
		b8: r.b8,
		cc: r.cc
	};
};
var $author$project$BoatCondition$boatOrder = _Platform_outgoingPort('boatOrder', $elm$json$Json$Encode$string);
var $author$project$BoatCondition$update = F2(
	function (msg, reading) {
		if (!msg.$) {
			var next = msg.a;
			return _Utils_Tuple2(
				$elm$core$Maybe$Just(
					$author$project$BoatCondition$describe(next)),
				$elm$core$Platform$Cmd$none);
		} else {
			return _Utils_Tuple2(
				reading,
				$author$project$BoatCondition$boatOrder('repair'));
		}
	});
var $author$project$BoatCondition$boatReading = _Platform_incomingPort(
	'boatReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (systemConditions) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (repairEnabled) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (subsystems) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (cavitation) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (outerHull) {
											return A2(
												$elm$json$Json$Decode$andThen,
												function (hullLabel) {
													return A2(
														$elm$json$Json$Decode$andThen,
														function (vertical) {
															return A2(
																$elm$json$Json$Decode$andThen,
																function (fuelLeak) {
																	return A2(
																		$elm$json$Json$Decode$andThen,
																		function (fuelFire) {
																			return A2(
																				$elm$json$Json$Decode$andThen,
																				function (ballast) {
																					return A2(
																						$elm$json$Json$Decode$andThen,
																						function (repair) {
																							return A2(
																								$elm$json$Json$Decode$andThen,
																								function (water) {
																									return A2(
																										$elm$json$Json$Decode$andThen,
																										function (limit) {
																											return A2(
																												$elm$json$Json$Decode$andThen,
																												function (flood) {
																													return A2(
																														$elm$json$Json$Decode$andThen,
																														function (hull) {
																															return A2(
																																$elm$json$Json$Decode$andThen,
																																function (rpm) {
																																	return $elm$json$Json$Decode$succeed(
																																		{gP: rpm, gX: hull, d0: flood, cs: limit, hq: water, aH: repair, aJ: ballast, bO: fuelFire, bP: fuelLeak, db: vertical, iE: hullLabel, aW: outerHull, bV: cavitation, bZ: subsystems, b8: repairEnabled, cc: systemConditions});
																																},
																																A2($elm$json$Json$Decode$field, 'rpm', $elm$json$Json$Decode$float));
																														},
																														A2($elm$json$Json$Decode$field, 'hull', $elm$json$Json$Decode$float));
																												},
																												A2($elm$json$Json$Decode$field, 'flood', $elm$json$Json$Decode$float));
																										},
																										A2($elm$json$Json$Decode$field, 'limit', $elm$json$Json$Decode$float));
																								},
																								A2($elm$json$Json$Decode$field, 'water', $elm$json$Json$Decode$float));
																						},
																						A2($elm$json$Json$Decode$field, 'repair', $elm$json$Json$Decode$float));
																				},
																				A2($elm$json$Json$Decode$field, 'ballast', $elm$json$Json$Decode$float));
																		},
																		A2($elm$json$Json$Decode$field, 'fuelFire', $elm$json$Json$Decode$bool));
																},
																A2($elm$json$Json$Decode$field, 'fuelLeak', $elm$json$Json$Decode$bool));
														},
														A2($elm$json$Json$Decode$field, 'vertical', $elm$json$Json$Decode$float));
												},
												A2($elm$json$Json$Decode$field, 'hullLabel', $elm$json$Json$Decode$string));
										},
										A2($elm$json$Json$Decode$field, 'outerHull', $elm$json$Json$Decode$float));
								},
								A2($elm$json$Json$Decode$field, 'cavitation', $elm$json$Json$Decode$float));
						},
						A2(
							$elm$json$Json$Decode$field,
							'subsystems',
							$elm$json$Json$Decode$list(
								A2(
									$elm$json$Json$Decode$andThen,
									function (condition) {
										return A2(
											$elm$json$Json$Decode$andThen,
											function (label) {
												return A2(
													$elm$json$Json$Decode$andThen,
													function (name) {
														return $elm$json$Json$Decode$succeed(
															{cn: name, hg: label, iz: condition});
													},
													A2($elm$json$Json$Decode$field, 'name', $elm$json$Json$Decode$string));
											},
											A2($elm$json$Json$Decode$field, 'label', $elm$json$Json$Decode$string));
									},
									A2($elm$json$Json$Decode$field, 'condition', $elm$json$Json$Decode$float)))));
				},
				A2($elm$json$Json$Decode$field, 'repairEnabled', $elm$json$Json$Decode$bool));
		},
		A2(
			$elm$json$Json$Decode$field,
			'systemConditions',
			$elm$json$Json$Decode$list($elm$json$Json$Decode$float))));
var $author$project$BoatCondition$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2($elm$core$Maybe$Nothing, $elm$core$Platform$Cmd$none);
		},
		kb: $author$project$BoatCondition$view,
		kC: $author$project$BoatCondition$update,
		lf: function (_v1) {
			return $author$project$BoatCondition$boatReading($author$project$BoatCondition$Read);
		}
	});
var $author$project$TimeControls$Read = function (a) {
	return {$: 0, a: a};
};
var $author$project$UiTime$rates = _List_fromArray(
	[1, 5, 20]);
var $author$project$TimeControls$Choose = function (a) {
	return {$: 1, a: a};
};
var $author$project$TimeControls$view = function (_v0) {
	var reading = _v0.O;
	var save = _v0.X;
	return A2(
		$elm$html$Html$div,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$class('time-controls')
			]),
		A2(
			$elm$core$List$cons,
			A2(
				$elm$html$Html$span,
				_List_Nil,
				_List_fromArray(
					[
						$elm$html$Html$text('TIME')
					])),
			_Utils_ap(
				A2(
					$elm$core$List$map,
					function (rate) {
						return A2(
							$elm$html$Html$button,
							_List_fromArray(
								[
									A2(
									$elm$html$Html$Attributes$attribute,
									'data-time',
									$elm$core$String$fromInt(rate)),
									$elm$html$Html$Attributes$classList(
									_List_fromArray(
										[
											_Utils_Tuple2(
											'active',
											_Utils_eq(rate, reading.bg))
										])),
									$elm$html$Html$Attributes$disabled(!reading.cU),
									$elm$html$Html$Events$onClick(
									$author$project$TimeControls$Choose(rate))
								]),
							_List_fromArray(
								[
									$elm$html$Html$text(
									$elm$core$String$fromInt(rate) + '×')
								]));
					},
					$author$project$UiTime$rates),
				_List_fromArray(
					[
						A2(
						$elm$html$Html$span,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$class('footer-rule')
							]),
						_List_Nil),
						A2(
						$elm$html$Html$span,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('save-status')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text(save.av)
							]))
					]))));
};
var $author$project$TimeControls$Saved = function (a) {
	return {$: 2, a: a};
};
var $elm$core$Process$sleep = _Process_sleep;
var $author$project$TimeControls$SaveStatus = F3(
	function (text, warning, sequence) {
		return {av: text, bJ: warning, eY: sequence};
	});
var $author$project$TimeControls$SaveExpired = function (a) {
	return {$: 3, a: a};
};
var $author$project$TimeControls$saveProblem = function (outcome) {
	var _v0 = _Utils_Tuple3(outcome.hD, outcome.J, outcome.kw);
	if (!_v0.a) {
		return 'Patrol progress could not be saved.';
	} else {
		if (!_v0.b) {
			if (!_v0.c) {
				return 'Photos and service record could not be saved.';
			} else {
				return 'Photos could not be saved.';
			}
		} else {
			if (!_v0.c) {
				return 'Service record could not be saved.';
			} else {
				return '';
			}
		}
	}
};
var $author$project$TimeControls$autosaveWarning = _Platform_outgoingPort('autosaveWarning', $elm$json$Json$Encode$string);
var $author$project$TimeControls$saved = F2(
	function (outcome, prior) {
		var sequence = prior.eY + 1;
		var warning = $author$project$TimeControls$saveProblem(outcome);
		return $elm$core$String$isEmpty(warning) ? _Utils_Tuple2(
			A3($author$project$TimeControls$SaveStatus, 'PATROL SAVED', '', sequence),
			A2(
				$elm$core$Task$perform,
				function (_v0) {
					return $author$project$TimeControls$SaveExpired(sequence);
				},
				$elm$core$Process$sleep(1400))) : _Utils_Tuple2(
			A3($author$project$TimeControls$SaveStatus, warning, warning, sequence),
			_Utils_eq(warning, prior.bJ) ? $elm$core$Platform$Cmd$none : $author$project$TimeControls$autosaveWarning(warning));
	});
var $author$project$TimeControls$timeOrder = _Platform_outgoingPort(
	'timeOrder',
	function ($) {
		return $elm$json$Json$Encode$object(
			_List_fromArray(
				[
					_Utils_Tuple2(
					'seq',
					$elm$json$Json$Encode$int($.p)),
					_Utils_Tuple2(
					'rate',
					$elm$json$Json$Encode$int($.bg))
				]));
	});
var $author$project$TimeControls$autosaveLabel = 'LOCAL AUTOSAVE';
var $author$project$TimeControls$update = F2(
	function (msg, model) {
		switch (msg.$) {
			case 0:
				var reading = msg.a;
				var _v1 = model.bH;
				if (!_v1.$) {
					var rate = _v1.a;
					return (_Utils_cmp(reading.hO, model.p) > -1) ? _Utils_Tuple2(
						_Utils_update(
							model,
							{bH: $elm$core$Maybe$Nothing, O: reading}),
						$elm$core$Platform$Cmd$none) : _Utils_Tuple2(
						_Utils_update(
							model,
							{
								O: _Utils_update(
									reading,
									{bg: rate})
							}),
						$elm$core$Platform$Cmd$none);
				} else {
					return _Utils_Tuple2(
						_Utils_update(
							model,
							{O: reading}),
						$elm$core$Platform$Cmd$none);
				}
			case 1:
				var rate = msg.a;
				var reading = model.O;
				return _Utils_Tuple2(
					_Utils_update(
						model,
						{
							p: model.p + 1,
							bH: $elm$core$Maybe$Just(rate),
							O: _Utils_update(
								reading,
								{bg: rate})
						}),
					$author$project$TimeControls$timeOrder(
						{p: model.p + 1, bg: rate}));
			case 2:
				var outcome = msg.a;
				var _v2 = A2($author$project$TimeControls$saved, outcome, model.X);
				var status = _v2.a;
				var effect = _v2.b;
				return _Utils_Tuple2(
					_Utils_update(
						model,
						{X: status}),
					effect);
			default:
				var sequence = msg.a;
				var current = model.X;
				return _Utils_eq(sequence, current.eY) ? _Utils_Tuple2(
					_Utils_update(
						model,
						{
							X: _Utils_update(
								current,
								{av: $author$project$TimeControls$autosaveLabel})
						}),
					$elm$core$Platform$Cmd$none) : _Utils_Tuple2(model, $elm$core$Platform$Cmd$none);
		}
	});
var $author$project$TimeControls$timeReading = _Platform_incomingPort(
	'timeReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (handled) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (enabled) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (rate) {
							return $elm$json$Json$Decode$succeed(
								{bg: rate, cU: enabled, hO: handled});
						},
						A2($elm$json$Json$Decode$field, 'rate', $elm$json$Json$Decode$int));
				},
				A2($elm$json$Json$Decode$field, 'enabled', $elm$json$Json$Decode$bool));
		},
		A2($elm$json$Json$Decode$field, 'handled', $elm$json$Json$Decode$int)));
var $author$project$TimeControls$autosaveReading = _Platform_incomingPort(
	'autosaveReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (record) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (photos) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (patrol) {
							return $elm$json$Json$Decode$succeed(
								{hD: patrol, J: photos, kw: record});
						},
						A2($elm$json$Json$Decode$field, 'patrol', $elm$json$Json$Decode$bool));
				},
				A2($elm$json$Json$Decode$field, 'photos', $elm$json$Json$Decode$bool));
		},
		A2($elm$json$Json$Decode$field, 'record', $elm$json$Json$Decode$bool)));
var $author$project$TimeControls$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2(
				{
					p: 0,
					X: A3($author$project$TimeControls$SaveStatus, $author$project$TimeControls$autosaveLabel, '', 0),
					bH: $elm$core$Maybe$Nothing,
					O: {bg: 1, cU: true, hO: 0}
				},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$TimeControls$view,
		kC: $author$project$TimeControls$update,
		lf: function (_v1) {
			return $elm$core$Platform$Sub$batch(
				_List_fromArray(
					[
						$author$project$TimeControls$timeReading($author$project$TimeControls$Read),
						$author$project$TimeControls$autosaveReading($author$project$TimeControls$Saved)
					]));
		}
	});
var $author$project$StatusTicker$Next = {$: 2};
var $elm$html$Html$Attributes$tabindex = function (n) {
	return A2(
		_VirtualDom_attribute,
		'tabIndex',
		$elm$core$String$fromInt(n));
};
var $author$project$StatusTicker$view = function (model) {
	return A2(
		$elm$html$Html$div,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$id('status-ticker'),
				$elm$html$Html$Attributes$hidden(
				$elm$core$List$isEmpty(model.bG))
			]),
		_List_fromArray(
			[
				A3(
				$elm$html$Html$Keyed$node,
				'div',
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('ticker-items'),
						A2($elm$html$Html$Attributes$attribute, 'role', 'region'),
						A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Current patrol notices'),
						$elm$html$Html$Attributes$tabindex(0)
					]),
				A2(
					$elm$core$List$map,
					function (n) {
						return _Utils_Tuple2(
							n.dE,
							A2(
								$elm$html$Html$span,
								_List_fromArray(
									[
										$elm$html$Html$Attributes$classList(
										_List_fromArray(
											[
												_Utils_Tuple2(
												'critical',
												A2($elm$core$Maybe$withDefault, false, n.id))
											]))
									]),
								_List_fromArray(
									[
										$elm$html$Html$text(n.av)
									])));
					},
					model.bG)),
				A2(
				$elm$html$Html$button,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('ticker-next'),
						A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Show next patrol notice'),
						$elm$html$Html$Attributes$hidden(!model.di),
						$elm$html$Html$Events$onClick($author$project$StatusTicker$Next)
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('›')
					]))
			]));
};
var $elm$core$Task$onError = _Scheduler_onError;
var $elm$core$Task$attempt = F2(
	function (resultToMessage, task) {
		return $elm$core$Task$command(
			A2(
				$elm$core$Task$onError,
				A2(
					$elm$core$Basics$composeL,
					A2($elm$core$Basics$composeL, $elm$core$Task$succeed, resultToMessage),
					$elm$core$Result$Err),
				A2(
					$elm$core$Task$andThen,
					A2(
						$elm$core$Basics$composeL,
						A2($elm$core$Basics$composeL, $elm$core$Task$succeed, resultToMessage),
						$elm$core$Result$Ok),
					task)));
	});
var $author$project$StatusTicker$Scrolled = {$: 3};
var $elm$browser$Browser$Dom$getViewportOf = _Browser_getViewportOf;
var $elm$browser$Browser$Dom$setViewportOf = _Browser_setViewportOf;
var $author$project$StatusTicker$page = A2(
	$elm$core$Task$attempt,
	function (_v0) {
		return $author$project$StatusTicker$Scrolled;
	},
	A2(
		$elm$core$Task$andThen,
		function (v) {
			return A3(
				$elm$browser$Browser$Dom$setViewportOf,
				'ticker-items',
				(_Utils_cmp(v.aU.l + v.aU.bt, v.kk.bt - 1) < 0) ? (v.aU.l + v.aU.bt) : 0,
				v.aU.m);
		},
		$elm$browser$Browser$Dom$getViewportOf('ticker-items')));
var $author$project$StatusTicker$Measured = function (a) {
	return {$: 1, a: a};
};
var $author$project$StatusTicker$measure = A2(
	$elm$core$Task$attempt,
	A2(
		$elm$core$Basics$composeR,
		$elm$core$Result$withDefault(false),
		$author$project$StatusTicker$Measured),
	A3(
		$elm$core$Task$map2,
		F2(
			function (items, ticker) {
				return _Utils_cmp(items.kk.bt, ticker.aU.bt) > 0;
			}),
		$elm$browser$Browser$Dom$getViewportOf('ticker-items'),
		$elm$browser$Browser$Dom$getViewportOf('status-ticker')));
var $author$project$StatusTicker$one = A2(
	$elm$core$Basics$composeR,
	$elm$core$Maybe$map($elm$core$List$singleton),
	$elm$core$Maybe$withDefault(_List_Nil));
var $elm$core$List$append = F2(
	function (xs, ys) {
		if (!ys.b) {
			return xs;
		} else {
			return A3($elm$core$List$foldr, $elm$core$List$cons, ys, xs);
		}
	});
var $elm$core$List$concat = function (lists) {
	return A3($elm$core$List$foldr, $elm$core$List$append, _List_Nil, lists);
};
var $author$project$Sim$Mechanics$delta = F2(
	function (a, b) {
		return A2($author$project$Sim$Math$remainder, (a - b) + 540, 360) - 180;
	});
var $author$project$StatusTicker$Notice = F3(
	function (id, text, critical) {
		return {dE: id, av: text, id: critical};
	});
var $author$project$StatusTicker$ordinary = F2(
	function (id_, words) {
		return A3($author$project$StatusTicker$Notice, id_, words, $elm$core$Maybe$Nothing);
	});
var $author$project$StatusTicker$course = function (context) {
	return ((context.kb !== 'drone') && ((!context.ko) && ($elm$core$Basics$abs(
		A2($author$project$Sim$Mechanics$delta, context.lg, context.kI)) >= 0.05))) ? _List_fromArray(
		[
			A2($author$project$StatusTicker$ordinary, 'course', 'Course correction requires forward or reverse movement.')
		]) : _List_Nil;
};
var $author$project$StatusTicker$etaText = F4(
	function (arrival, now, rate, paused) {
		var seconds = A2(
			$elm$core$Basics$max,
			0,
			$elm$core$Basics$ceiling(arrival - now));
		var elapsed = paused ? 'paused' : ($elm$core$String$fromInt(
			$elm$core$Basics$ceiling(seconds / rate)) + ' real s');
		return $elm$core$String$fromInt(seconds) + (' patrol s (' + (elapsed + ')'));
	});
var $author$project$Sim$PatrolCalendar$daySeconds = 2880;
var $author$project$StatusTicker$shipTime = F2(
	function (startHour, arrival) {
		var stamp = 1000 * ((startHour * 3600) + ((A2($author$project$Sim$Math$remainder, arrival, $author$project$Sim$PatrolCalendar$daySeconds) * 86400) / $author$project$Sim$PatrolCalendar$daySeconds));
		var millis = (stamp < 0) ? $elm$core$Basics$ceiling(stamp) : $elm$core$Basics$floor(stamp);
		var minutes = A2(
			$elm$core$Basics$modBy,
			1440,
			$elm$core$Basics$floor(millis / 60000));
		var pad = A2(
			$elm$core$Basics$composeR,
			$elm$core$String$fromInt,
			A2($elm$core$String$padLeft, 2, '0'));
		return pad((minutes / 60) | 0) + (':' + pad(
			A2($elm$core$Basics$modBy, 60, minutes)));
	});
var $author$project$StatusTicker$torpedo = F2(
	function (context, threat) {
		var arrival = A2($elm$core$Maybe$withDefault, 0, threat.hH);
		var number = $elm$core$String$fromFloat(threat.dE);
		return A3(
			$author$project$StatusTicker$Notice,
			'torpedo-' + number,
			'Torpedo likely targeting us! ETA ' + (A2($author$project$StatusTicker$shipTime, context.iP, arrival) + (' ship · ' + (A4($author$project$StatusTicker$etaText, arrival, context.bi, context.bg, context.aF) + (' · T' + number)))),
			$elm$core$Maybe$Just(true));
	});
var $elm$core$Basics$atan2 = _Basics_atan2;
var $elm$core$Basics$pi = _Basics_pi;
var $elm$core$Maybe$andThen = F2(
	function (callback, maybeValue) {
		if (!maybeValue.$) {
			var value = maybeValue.a;
			return callback(value);
		} else {
			return $elm$core$Maybe$Nothing;
		}
	});
var $author$project$Sim$Finite$Beyond = {$: 1};
var $author$project$Sim$Finite$Finite = $elm$core$Basics$identity;
var $author$project$Sim$Finite$Within = function (a) {
	return {$: 0, a: a};
};
var $author$project$Sim$Finite$minimumNormal = 2.2250738585072014e-308;
var $author$project$Sim$Finite$normal = function (v) {
	return $author$project$Sim$Math$isZero(v) ? 0 : ((_Utils_cmp(
		$author$project$Sim$Math$abs(v),
		$author$project$Sim$Finite$minimumNormal) < 0) ? ((v < 0) ? (-$author$project$Sim$Finite$minimumNormal) : $author$project$Sim$Finite$minimumNormal) : v);
};
var $author$project$Sim$Finite$Indeterminate = {$: 2};
var $author$project$Sim$Finite$settle = function (_v0) {
	var v = _v0;
	return $elm$core$Basics$isNaN(v) ? $author$project$Sim$Finite$Indeterminate : ((1.7976931348623157e308 <= $author$project$Sim$Math$abs(v)) ? $author$project$Sim$Finite$Beyond : $author$project$Sim$Finite$Within(
		$author$project$Sim$Finite$normal(v)));
};
var $author$project$Sim$Finite$NonZero = $elm$core$Basics$identity;
var $author$project$Sim$Finite$nonZero = function (_v0) {
	var v = _v0;
	return $author$project$Sim$Math$isZero(v) ? $elm$core$Maybe$Nothing : $elm$core$Maybe$Just(v);
};
var $author$project$Sim$Finite$Pending = $elm$core$Basics$identity;
var $author$project$Sim$Finite$fromFloat = $elm$core$Basics$identity;
var $author$project$Sim$Finite$divisor = function (raw) {
	var _v0 = $author$project$Sim$Finite$settle(
		$author$project$Sim$Finite$fromFloat(raw));
	if (!_v0.$) {
		var v = _v0.a;
		return $author$project$Sim$Finite$nonZero(v);
	} else {
		return $elm$core$Maybe$Nothing;
	}
};
var $author$project$Sim$Finite$value = function (_v0) {
	var v = _v0;
	return v;
};
var $author$project$Sim$Math$truthy = function (x) {
	return !($author$project$Sim$Math$isZero(x) || $elm$core$Basics$isNaN(x));
};
var $author$project$Sim$Finite$over = F2(
	function (_v0, _v1) {
		var a = _v0;
		var b = _v1;
		var r = a / b;
		return ($author$project$Sim$Math$isZero(r) && $author$project$Sim$Math$truthy(a)) ? (_Utils_eq(a < 0, b < 0) ? $author$project$Sim$Finite$minimumNormal : (-$author$project$Sim$Finite$minimumNormal)) : r;
	});
var $author$project$Sim$Finite$divide = F2(
	function (numerator, denominator) {
		return $author$project$Sim$Finite$settle(
			A2(
				$author$project$Sim$Finite$over,
				$author$project$Sim$Finite$fromFloat(numerator),
				denominator));
	});
var $author$project$Sim$Finite$quotient = F2(
	function (denominator, numerator) {
		var _v0 = A2($author$project$Sim$Finite$divide, numerator, denominator);
		if (!_v0.$) {
			var result = _v0.a;
			return $elm$core$Maybe$Just(
				$author$project$Sim$Finite$value(result));
		} else {
			return $elm$core$Maybe$Nothing;
		}
	});
var $author$project$Sim$Finite$ratio = F2(
	function (numerator, denominator) {
		return A2(
			$elm$core$Maybe$andThen,
			function (checked) {
				return A2($author$project$Sim$Finite$quotient, checked, numerator);
			},
			$author$project$Sim$Finite$divisor(denominator));
	});
var $author$project$Sim$Mechanics$degreesFromRadians = function (angle) {
	return A2($author$project$Sim$Finite$ratio, angle * 180, $elm$core$Basics$pi);
};
var $author$project$Sim$Mechanics$bearingFrom = F2(
	function (east, north) {
		return A2(
			$elm$core$Maybe$withDefault,
			0,
			A2(
				$elm$core$Maybe$map,
				function (angle) {
					return A2($author$project$Sim$Math$remainder, angle + 360, 360);
				},
				$author$project$Sim$Mechanics$degreesFromRadians(
					A2($elm$core$Basics$atan2, east, north))));
	});
var $author$project$Sim$Mechanics$bearingOfPoints = F4(
	function (ax, ay, bx, by) {
		return A2($author$project$Sim$Mechanics$bearingFrom, bx - ax, by - ay);
	});
var $author$project$Sim$Mechanics$bearing = F2(
	function (a, b) {
		return A4($author$project$Sim$Mechanics$bearingOfPoints, a.l, a.m, b.l, b.m);
	});
var $elm$core$Basics$sqrt = _Basics_sqrt;
var $author$project$Sim$Math$kahan = F3(
	function (magnitude, largest, _v0) {
		var sum = _v0.a;
		var compensation = _v0.b;
		var n = magnitude / largest;
		var summand = (n * n) - compensation;
		var preliminary = sum + summand;
		return _Utils_Tuple2(preliminary, (preliminary - sum) - summand);
	});
var $author$project$Sim$Math$hypot2 = F2(Math.hypot);
var $author$project$Sim$Mechanics$range2 = F4(
	function (ax, ay, bx, by) {
		return A2($author$project$Sim$Math$hypot2, ax - bx, ay - by);
	});
var $author$project$Sim$Mechanics$distance = F2(
	function (a, b) {
		return A4($author$project$Sim$Mechanics$range2, a.l, a.m, b.l, b.m);
	});
var $author$project$StatusTicker$lightning = function (context) {
	var _v0 = context.hF;
	if (!_v0.$) {
		var strike = _v0.a;
		return (context.jA && ((context.bi - strike.bi) <= 5)) ? _List_fromArray(
			[
				A2(
				$author$project$StatusTicker$ordinary,
				'lightning',
				'Lightning · ' + ($author$project$UiText$compass(
					A2($author$project$Sim$Mechanics$bearing, context, strike)) + ('° · ' + (A2(
					$author$project$Sim$Text$toFixed,
					1,
					A2($author$project$Sim$Mechanics$distance, context, strike) / 1000) + (' km' + (context.h4 ? ' · Thunder traveling' : ' · Enable sound for thunder'))))))
			]) : _List_Nil;
	} else {
		return _List_Nil;
	}
};
var $author$project$StatusTicker$describe = function (r) {
	if (r.hK.eN || (r.hK.et !== 'patrol')) {
		return _List_Nil;
	} else {
		var facts = r.hc;
		return $elm$core$List$concat(
			_List_fromArray(
				[
					A2(
					$elm$core$List$map,
					$author$project$StatusTicker$torpedo(r.hK),
					facts.h8),
					facts.hP,
					(facts.an === '') ? _List_Nil : _List_fromArray(
					[
						A2($author$project$StatusTicker$ordinary, 'sonar-transmission', facts.an)
					]),
					facts.hv,
					r.hK.jH ? $author$project$StatusTicker$one(
					A2(
						$elm$core$Maybe$map,
						function (score) {
							return A2(
								$author$project$StatusTicker$ordinary,
								'detection',
								facts.jP + (' · enemy suspicion ' + ($elm$core$String$fromFloat(score) + '%')));
						},
						facts.iQ)) : _List_Nil,
					$author$project$StatusTicker$one(facts.kf),
					facts.jx ? $author$project$StatusTicker$one(
					A2(
						$elm$core$Maybe$map,
						$author$project$StatusTicker$ordinary('signal-watch'),
						facts.gT)) : _List_Nil,
					$author$project$StatusTicker$one(facts.iv),
					r.hK.iV ? $author$project$StatusTicker$one(facts.gJ) : _List_Nil,
					$author$project$StatusTicker$course(r.hK),
					$author$project$StatusTicker$lightning(r.hK),
					facts.h1
				]));
	}
};
var $author$project$StatusTicker$update = F2(
	function (msg, model) {
		switch (msg.$) {
			case 0:
				var reading = msg.a;
				return _Utils_Tuple2(
					_Utils_update(
						model,
						{
							bG: $author$project$StatusTicker$describe(reading)
						}),
					$author$project$StatusTicker$measure);
			case 1:
				var overflows = msg.a;
				return _Utils_Tuple2(
					_Utils_update(
						model,
						{di: overflows}),
					$elm$core$Platform$Cmd$none);
			case 2:
				return _Utils_Tuple2(model, $author$project$StatusTicker$page);
			default:
				return _Utils_Tuple2(model, $elm$core$Platform$Cmd$none);
		}
	});
var $author$project$StatusTicker$Arrived = function (a) {
	return {$: 0, a: a};
};
var $author$project$StatusTicker$tickerReading = _Platform_incomingPort(
	'tickerReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (context) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (facts) {
					return $elm$json$Json$Decode$succeed(
						{hc: facts, hK: context});
				},
				A2(
					$elm$json$Json$Decode$field,
					'facts',
					A2(
						$elm$json$Json$Decode$andThen,
						function (suspicionLabel) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (hailRequested) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (transmission) {
											return A2(
												$elm$json$Json$Decode$andThen,
												function (suspicion) {
													return A2(
														$elm$json$Json$Decode$andThen,
														function (telegram) {
															return A2(
																$elm$json$Json$Decode$andThen,
																function (threats) {
																	return A2(
																		$elm$json$Json$Decode$andThen,
																		function (reports) {
																			return A2(
																				$elm$json$Json$Decode$andThen,
																				function (hazards) {
																					return A2(
																						$elm$json$Json$Decode$andThen,
																						function (damage) {
																							return A2(
																								$elm$json$Json$Decode$andThen,
																								function (fleet) {
																									return A2(
																										$elm$json$Json$Decode$andThen,
																										function (hail) {
																											return A2(
																												$elm$json$Json$Decode$andThen,
																												function (air) {
																													return $elm$json$Json$Decode$succeed(
																														{gJ: air, gT: hail, kf: fleet, hv: damage, hP: hazards, h1: reports, h8: threats, iv: telegram, iQ: suspicion, an: transmission, jx: hailRequested, jP: suspicionLabel});
																												},
																												A2(
																													$elm$json$Json$Decode$field,
																													'air',
																													$elm$json$Json$Decode$oneOf(
																														_List_fromArray(
																															[
																																$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
																																A2(
																																$elm$json$Json$Decode$map,
																																$elm$core$Maybe$Just,
																																A2(
																																	$elm$json$Json$Decode$andThen,
																																	function (critical) {
																																		return A2(
																																			$elm$json$Json$Decode$andThen,
																																			function (text) {
																																				return A2(
																																					$elm$json$Json$Decode$andThen,
																																					function (id) {
																																						return $elm$json$Json$Decode$succeed(
																																							{dE: id, av: text, id: critical});
																																					},
																																					A2($elm$json$Json$Decode$field, 'id', $elm$json$Json$Decode$string));
																																			},
																																			A2($elm$json$Json$Decode$field, 'text', $elm$json$Json$Decode$string));
																																	},
																																	A2(
																																		$elm$json$Json$Decode$field,
																																		'critical',
																																		$elm$json$Json$Decode$oneOf(
																																			_List_fromArray(
																																				[
																																					$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
																																					A2($elm$json$Json$Decode$map, $elm$core$Maybe$Just, $elm$json$Json$Decode$bool)
																																				])))))
																															]))));
																										},
																										A2(
																											$elm$json$Json$Decode$field,
																											'hail',
																											$elm$json$Json$Decode$oneOf(
																												_List_fromArray(
																													[
																														$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
																														A2($elm$json$Json$Decode$map, $elm$core$Maybe$Just, $elm$json$Json$Decode$string)
																													]))));
																								},
																								A2(
																									$elm$json$Json$Decode$field,
																									'fleet',
																									$elm$json$Json$Decode$oneOf(
																										_List_fromArray(
																											[
																												$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
																												A2(
																												$elm$json$Json$Decode$map,
																												$elm$core$Maybe$Just,
																												A2(
																													$elm$json$Json$Decode$andThen,
																													function (critical) {
																														return A2(
																															$elm$json$Json$Decode$andThen,
																															function (text) {
																																return A2(
																																	$elm$json$Json$Decode$andThen,
																																	function (id) {
																																		return $elm$json$Json$Decode$succeed(
																																			{dE: id, av: text, id: critical});
																																	},
																																	A2($elm$json$Json$Decode$field, 'id', $elm$json$Json$Decode$string));
																															},
																															A2($elm$json$Json$Decode$field, 'text', $elm$json$Json$Decode$string));
																													},
																													A2(
																														$elm$json$Json$Decode$field,
																														'critical',
																														$elm$json$Json$Decode$oneOf(
																															_List_fromArray(
																																[
																																	$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
																																	A2($elm$json$Json$Decode$map, $elm$core$Maybe$Just, $elm$json$Json$Decode$bool)
																																])))))
																											]))));
																						},
																						A2(
																							$elm$json$Json$Decode$field,
																							'damage',
																							$elm$json$Json$Decode$list(
																								A2(
																									$elm$json$Json$Decode$andThen,
																									function (critical) {
																										return A2(
																											$elm$json$Json$Decode$andThen,
																											function (text) {
																												return A2(
																													$elm$json$Json$Decode$andThen,
																													function (id) {
																														return $elm$json$Json$Decode$succeed(
																															{dE: id, av: text, id: critical});
																													},
																													A2($elm$json$Json$Decode$field, 'id', $elm$json$Json$Decode$string));
																											},
																											A2($elm$json$Json$Decode$field, 'text', $elm$json$Json$Decode$string));
																									},
																									A2(
																										$elm$json$Json$Decode$field,
																										'critical',
																										$elm$json$Json$Decode$oneOf(
																											_List_fromArray(
																												[
																													$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
																													A2($elm$json$Json$Decode$map, $elm$core$Maybe$Just, $elm$json$Json$Decode$bool)
																												])))))));
																				},
																				A2(
																					$elm$json$Json$Decode$field,
																					'hazards',
																					$elm$json$Json$Decode$list(
																						A2(
																							$elm$json$Json$Decode$andThen,
																							function (critical) {
																								return A2(
																									$elm$json$Json$Decode$andThen,
																									function (text) {
																										return A2(
																											$elm$json$Json$Decode$andThen,
																											function (id) {
																												return $elm$json$Json$Decode$succeed(
																													{dE: id, av: text, id: critical});
																											},
																											A2($elm$json$Json$Decode$field, 'id', $elm$json$Json$Decode$string));
																									},
																									A2($elm$json$Json$Decode$field, 'text', $elm$json$Json$Decode$string));
																							},
																							A2(
																								$elm$json$Json$Decode$field,
																								'critical',
																								$elm$json$Json$Decode$oneOf(
																									_List_fromArray(
																										[
																											$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
																											A2($elm$json$Json$Decode$map, $elm$core$Maybe$Just, $elm$json$Json$Decode$bool)
																										])))))));
																		},
																		A2(
																			$elm$json$Json$Decode$field,
																			'reports',
																			$elm$json$Json$Decode$list(
																				A2(
																					$elm$json$Json$Decode$andThen,
																					function (critical) {
																						return A2(
																							$elm$json$Json$Decode$andThen,
																							function (text) {
																								return A2(
																									$elm$json$Json$Decode$andThen,
																									function (id) {
																										return $elm$json$Json$Decode$succeed(
																											{dE: id, av: text, id: critical});
																									},
																									A2($elm$json$Json$Decode$field, 'id', $elm$json$Json$Decode$string));
																							},
																							A2($elm$json$Json$Decode$field, 'text', $elm$json$Json$Decode$string));
																					},
																					A2(
																						$elm$json$Json$Decode$field,
																						'critical',
																						$elm$json$Json$Decode$oneOf(
																							_List_fromArray(
																								[
																									$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
																									A2($elm$json$Json$Decode$map, $elm$core$Maybe$Just, $elm$json$Json$Decode$bool)
																								])))))));
																},
																A2(
																	$elm$json$Json$Decode$field,
																	'threats',
																	$elm$json$Json$Decode$list(
																		A2(
																			$elm$json$Json$Decode$andThen,
																			function (arrival) {
																				return A2(
																					$elm$json$Json$Decode$andThen,
																					function (id) {
																						return $elm$json$Json$Decode$succeed(
																							{dE: id, hH: arrival});
																					},
																					A2($elm$json$Json$Decode$field, 'id', $elm$json$Json$Decode$float));
																			},
																			A2(
																				$elm$json$Json$Decode$field,
																				'arrival',
																				$elm$json$Json$Decode$oneOf(
																					_List_fromArray(
																						[
																							$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
																							A2($elm$json$Json$Decode$map, $elm$core$Maybe$Just, $elm$json$Json$Decode$float)
																						])))))));
														},
														A2(
															$elm$json$Json$Decode$field,
															'telegram',
															$elm$json$Json$Decode$oneOf(
																_List_fromArray(
																	[
																		$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
																		A2(
																		$elm$json$Json$Decode$map,
																		$elm$core$Maybe$Just,
																		A2(
																			$elm$json$Json$Decode$andThen,
																			function (critical) {
																				return A2(
																					$elm$json$Json$Decode$andThen,
																					function (text) {
																						return A2(
																							$elm$json$Json$Decode$andThen,
																							function (id) {
																								return $elm$json$Json$Decode$succeed(
																									{dE: id, av: text, id: critical});
																							},
																							A2($elm$json$Json$Decode$field, 'id', $elm$json$Json$Decode$string));
																					},
																					A2($elm$json$Json$Decode$field, 'text', $elm$json$Json$Decode$string));
																			},
																			A2(
																				$elm$json$Json$Decode$field,
																				'critical',
																				$elm$json$Json$Decode$oneOf(
																					_List_fromArray(
																						[
																							$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
																							A2($elm$json$Json$Decode$map, $elm$core$Maybe$Just, $elm$json$Json$Decode$bool)
																						])))))
																	]))));
												},
												A2(
													$elm$json$Json$Decode$field,
													'suspicion',
													$elm$json$Json$Decode$oneOf(
														_List_fromArray(
															[
																$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
																A2($elm$json$Json$Decode$map, $elm$core$Maybe$Just, $elm$json$Json$Decode$float)
															]))));
										},
										A2($elm$json$Json$Decode$field, 'transmission', $elm$json$Json$Decode$string));
								},
								A2($elm$json$Json$Decode$field, 'hailRequested', $elm$json$Json$Decode$bool));
						},
						A2($elm$json$Json$Decode$field, 'suspicionLabel', $elm$json$Json$Decode$string))));
		},
		A2(
			$elm$json$Json$Decode$field,
			'context',
			A2(
				$elm$json$Json$Decode$andThen,
				function (targetHeading) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (showSuspicion) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (opticalActive) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (airSupport) {
											return A2(
												$elm$json$Json$Decode$andThen,
												function (startHour) {
													return A2(
														$elm$json$Json$Decode$andThen,
														function (blackout) {
															return A2(
																$elm$json$Json$Decode$andThen,
																function (soundOn) {
																	return A2(
																		$elm$json$Json$Decode$andThen,
																		function (heading) {
																			return A2(
																				$elm$json$Json$Decode$andThen,
																				function (strike) {
																					return A2(
																						$elm$json$Json$Decode$andThen,
																						function (status) {
																							return A2(
																								$elm$json$Json$Decode$andThen,
																								function (paused) {
																									return A2(
																										$elm$json$Json$Decode$andThen,
																										function (speed) {
																											return A2(
																												$elm$json$Json$Decode$andThen,
																												function (view) {
																													return A2(
																														$elm$json$Json$Decode$andThen,
																														function (time) {
																															return A2(
																																$elm$json$Json$Decode$andThen,
																																function (rate) {
																																	return A2(
																																		$elm$json$Json$Decode$andThen,
																																		function (y) {
																																			return A2(
																																				$elm$json$Json$Decode$andThen,
																																				function (x) {
																																					return $elm$json$Json$Decode$succeed(
																																						{l: x, m: y, bg: rate, bi: time, kb: view, ko: speed, aF: paused, et: status, hF: strike, kI: heading, h4: soundOn, eN: blackout, iP: startHour, iV: airSupport, jA: opticalActive, jH: showSuspicion, lg: targetHeading});
																																				},
																																				A2($elm$json$Json$Decode$field, 'x', $elm$json$Json$Decode$float));
																																		},
																																		A2($elm$json$Json$Decode$field, 'y', $elm$json$Json$Decode$float));
																																},
																																A2($elm$json$Json$Decode$field, 'rate', $elm$json$Json$Decode$float));
																														},
																														A2($elm$json$Json$Decode$field, 'time', $elm$json$Json$Decode$float));
																												},
																												A2($elm$json$Json$Decode$field, 'view', $elm$json$Json$Decode$string));
																										},
																										A2($elm$json$Json$Decode$field, 'speed', $elm$json$Json$Decode$float));
																								},
																								A2($elm$json$Json$Decode$field, 'paused', $elm$json$Json$Decode$bool));
																						},
																						A2($elm$json$Json$Decode$field, 'status', $elm$json$Json$Decode$string));
																				},
																				A2(
																					$elm$json$Json$Decode$field,
																					'strike',
																					$elm$json$Json$Decode$oneOf(
																						_List_fromArray(
																							[
																								$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
																								A2(
																								$elm$json$Json$Decode$map,
																								$elm$core$Maybe$Just,
																								A2(
																									$elm$json$Json$Decode$andThen,
																									function (time) {
																										return A2(
																											$elm$json$Json$Decode$andThen,
																											function (y) {
																												return A2(
																													$elm$json$Json$Decode$andThen,
																													function (x) {
																														return $elm$json$Json$Decode$succeed(
																															{l: x, m: y, bi: time});
																													},
																													A2($elm$json$Json$Decode$field, 'x', $elm$json$Json$Decode$float));
																											},
																											A2($elm$json$Json$Decode$field, 'y', $elm$json$Json$Decode$float));
																									},
																									A2($elm$json$Json$Decode$field, 'time', $elm$json$Json$Decode$float)))
																							]))));
																		},
																		A2($elm$json$Json$Decode$field, 'heading', $elm$json$Json$Decode$float));
																},
																A2($elm$json$Json$Decode$field, 'soundOn', $elm$json$Json$Decode$bool));
														},
														A2($elm$json$Json$Decode$field, 'blackout', $elm$json$Json$Decode$bool));
												},
												A2($elm$json$Json$Decode$field, 'startHour', $elm$json$Json$Decode$float));
										},
										A2($elm$json$Json$Decode$field, 'airSupport', $elm$json$Json$Decode$bool));
								},
								A2($elm$json$Json$Decode$field, 'opticalActive', $elm$json$Json$Decode$bool));
						},
						A2($elm$json$Json$Decode$field, 'showSuspicion', $elm$json$Json$Decode$bool));
				},
				A2($elm$json$Json$Decode$field, 'targetHeading', $elm$json$Json$Decode$float)))));
var $author$project$StatusTicker$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2(
				{bG: _List_Nil, di: false},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$StatusTicker$view,
		kC: $author$project$StatusTicker$update,
		lf: function (_v1) {
			return $author$project$StatusTicker$tickerReading($author$project$StatusTicker$Arrived);
		}
	});
var $author$project$UiText$clock = function (hour) {
	var seconds = A2(
		$elm$core$Basics$modBy,
		86400,
		$elm$core$Basics$floor(hour * 3600));
	return _Utils_ap(
		A2($author$project$UiText$pad, 2, (seconds / 3600) | 0),
		A2(
			$author$project$UiText$pad,
			2,
			A2($elm$core$Basics$modBy, 60, (seconds / 60) | 0)));
};
var $author$project$StationStrip$Bottomed = 0;
var $author$project$StationStrip$Surfaced = 1;
var $author$project$StationStrip$Submerged = 4;
var $author$project$StationStrip$SilentRunning = 3;
var $author$project$StationStrip$PeriscopeDepth = 2;
var $author$project$StationStrip$station = function (r) {
	return r.bL ? 0 : (r.iu ? 1 : ((r.kd <= 15) ? 2 : (r.bB ? 3 : 4)));
};
var $author$project$Sim$VehicleStatus$surfaceDepth = 1;
var $author$project$Sim$VehicleStatus$isSurfaced = function (s) {
	return (!($elm$core$Basics$isNaN(s.kd) || $elm$core$Basics$isInfinite(s.kd))) && (_Utils_cmp(s.kd, $author$project$Sim$VehicleStatus$surfaceDepth) < 1);
};
var $author$project$StationStrip$describe = function (r) {
	return {
		gQ: r.gQ,
		gW: r.gW,
		kd: r.kd,
		bB: r.bB,
		bK: r.E + (' · ' + (r.bK + (' · SEA ' + $elm$core$String$fromFloat(r.is)))),
		bL: r.bL,
		iu: $author$project$Sim$VehicleStatus$isSurfaced(r)
	};
};
var $author$project$StationStrip$stationText = function (s) {
	switch (s) {
		case 0:
			return 'RESTING ON THE BOTTOM';
		case 1:
			return 'SURFACED · EXPOSED';
		case 2:
			return 'PERISCOPE DEPTH';
		case 3:
			return 'SILENT RUNNING';
		default:
			return 'SUBMERGED';
	}
};
var $author$project$StationStrip$view = function (reading) {
	return A2(
		$elm$html$Html$div,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$class('station-strip')
			]),
		function () {
			if (reading.$ === 1) {
				return _List_fromArray(
					[
						A2(
						$elm$html$Html$span,
						_List_Nil,
						_List_fromArray(
							[
								A2(
								$elm$html$Html$i,
								_List_fromArray(
									[
										$elm$html$Html$Attributes$class('status-light')
									]),
								_List_Nil),
								$elm$html$Html$text(' '),
								A2(
								$elm$html$Html$b,
								_List_fromArray(
									[
										$elm$html$Html$Attributes$id('station-status')
									]),
								_List_fromArray(
									[
										$elm$html$Html$text('PERISCOPE DEPTH')
									]))
							])),
						A2(
						$elm$html$Html$span,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('weather')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text('SEA STATE 3 '),
								A2(
								$elm$html$Html$span,
								_List_Nil,
								_List_fromArray(
									[
										$elm$html$Html$text(' / ')
									])),
								$elm$html$Html$text(' DUSK')
							])),
						A2(
						$elm$html$Html$span,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('sim-time')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text('18:42:00')
							]))
					]);
			} else {
				var raw = reading.a;
				var r = $author$project$StationStrip$describe(raw);
				return _List_fromArray(
					[
						A2(
						$elm$html$Html$span,
						_List_Nil,
						_List_fromArray(
							[
								A2(
								$elm$html$Html$i,
								_List_fromArray(
									[
										$elm$html$Html$Attributes$class('status-light')
									]),
								_List_Nil),
								$elm$html$Html$text(' '),
								A2(
								$elm$html$Html$b,
								_List_fromArray(
									[
										$elm$html$Html$Attributes$id('station-status')
									]),
								_List_fromArray(
									[
										$elm$html$Html$text(
										$author$project$StationStrip$stationText(
											$author$project$StationStrip$station(r)))
									]))
							])),
						A2(
						$elm$html$Html$span,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('weather')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text(r.bK)
							])),
						A2(
						$elm$html$Html$span,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('sim-time')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text(
								r.gQ + (' · ' + ($author$project$UiText$clock(r.gW) + 'Z')))
							]))
					]);
			}
		}());
};
var $author$project$StationStrip$stationReading = _Platform_incomingPort(
	'stationReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (seaState) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (bottomed) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (weather) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (silent) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (phase) {
											return A2(
												$elm$json$Json$Decode$andThen,
												function (depth) {
													return A2(
														$elm$json$Json$Decode$andThen,
														function (hour) {
															return A2(
																$elm$json$Json$Decode$andThen,
																function (date) {
																	return $elm$json$Json$Decode$succeed(
																		{gQ: date, gW: hour, kd: depth, E: phase, bB: silent, bK: weather, bL: bottomed, is: seaState});
																},
																A2($elm$json$Json$Decode$field, 'date', $elm$json$Json$Decode$string));
														},
														A2($elm$json$Json$Decode$field, 'hour', $elm$json$Json$Decode$float));
												},
												A2($elm$json$Json$Decode$field, 'depth', $elm$json$Json$Decode$float));
										},
										A2($elm$json$Json$Decode$field, 'phase', $elm$json$Json$Decode$string));
								},
								A2($elm$json$Json$Decode$field, 'silent', $elm$json$Json$Decode$bool));
						},
						A2($elm$json$Json$Decode$field, 'weather', $elm$json$Json$Decode$string));
				},
				A2($elm$json$Json$Decode$field, 'bottomed', $elm$json$Json$Decode$bool));
		},
		A2($elm$json$Json$Decode$field, 'seaState', $elm$json$Json$Decode$float)));
var $author$project$StationStrip$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2($elm$core$Maybe$Nothing, $elm$core$Platform$Cmd$none);
		},
		kb: $author$project$StationStrip$view,
		kC: F2(
			function (reading, _v1) {
				return _Utils_Tuple2(
					$elm$core$Maybe$Just(reading),
					$elm$core$Platform$Cmd$none);
			}),
		lf: function (_v2) {
			return $author$project$StationStrip$stationReading($elm$core$Basics$identity);
		}
	});
var $author$project$PhotoGallery$Read = function (a) {
	return {$: 0, a: a};
};
var $author$project$PhotoGallery$Open = function (a) {
	return {$: 1, a: a};
};
var $author$project$PhotoGallery$card = function (c) {
	return _Utils_Tuple2(
		c.dE,
		A2(
			$elm$html$Html$button,
			_List_fromArray(
				[
					$elm$html$Html$Attributes$class('photo-card'),
					A2($elm$html$Html$Attributes$attribute, 'data-photo', c.dE),
					$elm$html$Html$Events$onClick(
					$author$project$PhotoGallery$Open(c.dE))
				]),
			_List_fromArray(
				[
					A2(
					$elm$html$Html$img,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$src(c.Y),
							$elm$html$Html$Attributes$alt(c.aK),
							A2($elm$html$Html$Attributes$attribute, 'loading', 'lazy')
						]),
					_List_Nil),
					A2(
					$elm$html$Html$strong,
					_List_Nil,
					_List_fromArray(
						[
							$elm$html$Html$text(c.aK)
						])),
					A2(
					$elm$html$Html$small,
					_List_Nil,
					_List_fromArray(
						[
							$elm$html$Html$text(c.cS)
						]))
				])));
};
var $author$project$PhotoGallery$view = function (r) {
	return A2(
		$elm$html$Html$div,
		_List_fromArray(
			[
				A2($elm$html$Html$Attributes$style, 'display', 'contents')
			]),
		_List_fromArray(
			[
				A3(
				$elm$html$Html$Keyed$node,
				'div',
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('photo-gallery'),
						$elm$html$Html$Attributes$class('photo-gallery'),
						$elm$html$Html$Attributes$classList(
						_List_fromArray(
							[
								_Utils_Tuple2(
								'hidden',
								(!r.ax) || $elm$core$List$isEmpty(r.J))
							])),
						A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Photographic evidence')
					]),
				A2($elm$core$List$map, $author$project$PhotoGallery$card, r.J)),
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('photo-empty'),
						$elm$html$Html$Attributes$class('photo-empty'),
						$elm$html$Html$Attributes$classList(
						_List_fromArray(
							[
								_Utils_Tuple2(
								'hidden',
								(!r.ax) || (!$elm$core$List$isEmpty(r.J)))
							]))
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('No photographs yet. Use the scope camera, ROV camera or orbital reconnaissance.')
					]))
			]));
};
var $author$project$PhotoDetails$location = function (p) {
	return (p.kA === 'satellite') ? _Utils_ap(
		A2(
			$elm$core$Maybe$withDefault,
			'COVERAGE UNKNOWN',
			A2(
				$elm$core$Maybe$map,
				function (n) {
					return $elm$core$String$fromInt(
						$elm$core$Basics$round(n * 100)) + '% COVERAGE';
				},
				p.kN)),
		p.kg ? ' · LIGHTS ONLY' : '') : ($author$project$UiText$compass(p.kE) + ('° · ' + ($elm$core$String$fromInt(
		$elm$core$Basics$round(p.kd)) + ' m')));
};
var $author$project$PhotoDetails$captureName = function (source) {
	switch (source) {
		case 'scope':
			return 'PERISCOPE';
		case 'drone':
			return 'ROV CAMERA';
		default:
			return 'ORBITAL RECON';
	}
};
var $author$project$PhotoDetails$recordedTime = function (seconds) {
	return $elm$core$String$fromInt(
		$elm$core$Basics$floor(seconds / 60)) + ('m ' + ($elm$core$String$fromInt(
		$elm$core$Basics$floor(
			A2($author$project$Sim$Math$remainder, seconds, 60))) + 's'));
};
var $author$project$PhotoDetails$text = function (photo) {
	return $author$project$PhotoDetails$captureName(photo.kA) + (' · CAPTURE ' + ($author$project$PhotoDetails$recordedTime(photo.kK) + (A2(
		$elm$core$Maybe$withDefault,
		'',
		A2(
			$elm$core$Maybe$map,
			function (time) {
				return ' · RECEIVED ' + $author$project$PhotoDetails$recordedTime(time);
			},
			photo.k1)) + (' · ' + $author$project$PhotoDetails$location(photo)))));
};
var $author$project$PhotoGallery$cards = function (photos) {
	return A2(
		$elm$core$List$map,
		function (p) {
			return {
				dE: p.dE,
				Y: p.Y,
				aK: p.aK,
				cS: $author$project$PhotoDetails$text(p.gZ)
			};
		},
		$elm$core$List$reverse(photos));
};
var $author$project$PhotoGallery$galleryOpen = _Platform_outgoingPort('galleryOpen', $elm$json$Json$Encode$string);
var $author$project$PhotoGallery$update = F2(
	function (msg, model) {
		if (!msg.$) {
			var r = msg.a;
			return _Utils_Tuple2(
				{
					ax: r.ax,
					J: $author$project$PhotoGallery$cards(r.J)
				},
				$elm$core$Platform$Cmd$none);
		} else {
			var photo = msg.a;
			return _Utils_Tuple2(
				model,
				$author$project$PhotoGallery$galleryOpen(photo));
		}
	});
var $author$project$PhotoGallery$galleryReading = _Platform_incomingPort(
	'galleryReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (photos) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (shown) {
					return $elm$json$Json$Decode$succeed(
						{ax: shown, J: photos});
				},
				A2($elm$json$Json$Decode$field, 'shown', $elm$json$Json$Decode$bool));
		},
		A2(
			$elm$json$Json$Decode$field,
			'photos',
			$elm$json$Json$Decode$list(
				A2(
					$elm$json$Json$Decode$andThen,
					function (caption) {
						return A2(
							$elm$json$Json$Decode$andThen,
							function (image) {
								return A2(
									$elm$json$Json$Decode$andThen,
									function (meta) {
										return A2(
											$elm$json$Json$Decode$andThen,
											function (id) {
												return $elm$json$Json$Decode$succeed(
													{dE: id, gZ: meta, Y: image, aK: caption});
											},
											A2($elm$json$Json$Decode$field, 'id', $elm$json$Json$Decode$string));
									},
									A2(
										$elm$json$Json$Decode$field,
										'meta',
										A2(
											$elm$json$Json$Decode$andThen,
											function (receivedAt) {
												return A2(
													$elm$json$Json$Decode$andThen,
													function (coverage) {
														return A2(
															$elm$json$Json$Decode$andThen,
															function (takenAt) {
																return A2(
																	$elm$json$Json$Decode$andThen,
																	function (bearing) {
																		return A2(
																			$elm$json$Json$Decode$andThen,
																			function (source) {
																				return A2(
																					$elm$json$Json$Decode$andThen,
																					function (night) {
																						return A2(
																							$elm$json$Json$Decode$andThen,
																							function (depth) {
																								return $elm$json$Json$Decode$succeed(
																									{kd: depth, kg: night, kA: source, kE: bearing, kK: takenAt, kN: coverage, k1: receivedAt});
																							},
																							A2($elm$json$Json$Decode$field, 'depth', $elm$json$Json$Decode$float));
																					},
																					A2($elm$json$Json$Decode$field, 'night', $elm$json$Json$Decode$bool));
																			},
																			A2($elm$json$Json$Decode$field, 'source', $elm$json$Json$Decode$string));
																	},
																	A2($elm$json$Json$Decode$field, 'bearing', $elm$json$Json$Decode$float));
															},
															A2($elm$json$Json$Decode$field, 'takenAt', $elm$json$Json$Decode$float));
													},
													A2(
														$elm$json$Json$Decode$field,
														'coverage',
														$elm$json$Json$Decode$oneOf(
															_List_fromArray(
																[
																	$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
																	A2($elm$json$Json$Decode$map, $elm$core$Maybe$Just, $elm$json$Json$Decode$float)
																]))));
											},
											A2(
												$elm$json$Json$Decode$field,
												'receivedAt',
												$elm$json$Json$Decode$oneOf(
													_List_fromArray(
														[
															$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
															A2($elm$json$Json$Decode$map, $elm$core$Maybe$Just, $elm$json$Json$Decode$float)
														]))))));
							},
							A2($elm$json$Json$Decode$field, 'image', $elm$json$Json$Decode$string));
					},
					A2($elm$json$Json$Decode$field, 'caption', $elm$json$Json$Decode$string))))));
var $author$project$PhotoGallery$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2(
				{ax: false, J: _List_Nil},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$PhotoGallery$view,
		kC: $author$project$PhotoGallery$update,
		lf: function (_v1) {
			return $author$project$PhotoGallery$galleryReading($author$project$PhotoGallery$Read);
		}
	});
var $author$project$PatrolReport$Read = function (a) {
	return {$: 0, a: a};
};
var $elm$html$Html$li = _VirtualDom_node('li');
var $elm$html$Html$ol = _VirtualDom_node('ol');
var $author$project$PatrolReport$stamp = function (found) {
	if (!found.$) {
		var s = found.a;
		return A2(
			$elm$html$Html$strong,
			_List_fromArray(
				[
					$elm$html$Html$Attributes$id('discipline-stamp'),
					A2(
					$elm$html$Html$Attributes$attribute,
					'style',
					'--stamp-angle:' + ($elm$core$String$fromFloat(s.ha) + 'deg'))
				]),
			_List_fromArray(
				[
					$elm$html$Html$text(s.eb)
				]));
	} else {
		return A2(
			$elm$html$Html$strong,
			_List_fromArray(
				[
					$elm$html$Html$Attributes$id('discipline-stamp'),
					$elm$html$Html$Attributes$hidden(true)
				]),
			_List_Nil);
	}
};
var $author$project$CaptainService$Totals = F4(
	function (completed, succeeded, partial, failed) {
		return {cF: failed, hW: partial, bS: completed, bU: succeeded};
	});
var $author$project$CaptainService$zero = A4($author$project$CaptainService$Totals, 0, 0, 0, 0);
var $author$project$CaptainService$starLabel = function (totals) {
	var stars = $elm$core$Basics$floor((totals.bU + (totals.hW / 2)) / 5);
	switch (stars) {
		case 0:
			return $elm$core$Maybe$Nothing;
		case 1:
			return $elm$core$Maybe$Just('★ 1 service star');
		default:
			return $elm$core$Maybe$Just(
				'★ ' + ($elm$core$String$fromInt(stars) + ' service stars'));
	}
};
var $author$project$CaptainService$addOutcome = F2(
	function (outcome, prior) {
		var incremented = _Utils_update(
			prior,
			{bS: prior.bS + 1});
		return outcome.j5 ? _Utils_update(
			incremented,
			{bU: incremented.bU + 1}) : (outcome.hW ? _Utils_update(
			incremented,
			{hW: incremented.hW + 1}) : _Utils_update(
			incremented,
			{cF: incremented.cF + 1}));
	});
var $author$project$CaptainService$caption = F2(
	function (name, outcomes) {
		if ($elm$core$String$isEmpty(name)) {
			return '';
		} else {
			var key = $elm$core$String$toLower(name);
			var totals = A3(
				$elm$core$List$foldl,
				F2(
					function (outcome, prior) {
						return _Utils_eq(
							$elm$core$String$toLower(outcome.kF),
							key) ? A2($author$project$CaptainService$addOutcome, outcome, prior) : prior;
					}),
				$author$project$CaptainService$zero,
				outcomes);
			return 'Captain ' + (name + A2(
				$elm$core$Maybe$withDefault,
				'',
				A2(
					$elm$core$Maybe$map,
					function (label) {
						return ' · ' + label;
					},
					$author$project$CaptainService$starLabel(totals))));
		}
	});
var $elm$html$Html$Attributes$autofocus = $elm$html$Html$Attributes$boolProperty('autofocus');
var $author$project$PatrolReport$AnotherPatrol = {$: 1};
var $author$project$PatrolReport$view = function (r) {
	return A2(
		$elm$html$Html$div,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$class('patrol-report')
			]),
		_List_fromArray(
			[
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('report-heading'),
						$elm$html$Html$Attributes$tabindex(-1),
						$elm$html$Html$Attributes$autofocus(true)
					]),
				_List_fromArray(
					[
						A2(
						$elm$html$Html$span,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$class('eyebrow'),
								$elm$html$Html$Attributes$id('result-type')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text('PATROL REPORT')
							])),
						A2(
						$elm$html$Html$h2,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('result-title')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text(r.eb)
							])),
						$author$project$PatrolReport$stamp(r.d9)
					])),
				A2(
				$elm$html$Html$p,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('result-captain')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text(
						A2($author$project$CaptainService$caption, r.kF, r.gp))
					])),
				A2(
				$elm$html$Html$p,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('result-body')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text(r.dI)
					])),
				A2(
				$elm$html$Html$section,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('patrol-medals'),
						$elm$html$Html$Attributes$hidden(
						_Utils_eq(r.cv, $elm$core$Maybe$Nothing)),
						A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Commendations')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text(
						A2($elm$core$Maybe$withDefault, '', r.cv))
					])),
				A2(
				$elm$html$Html$section,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('patrol-debrief'),
						$elm$html$Html$Attributes$hidden(
						$elm$core$List$isEmpty(r.cR))
					]),
				_List_fromArray(
					[
						A2(
						$elm$html$Html$h3,
						_List_Nil,
						_List_fromArray(
							[
								$elm$html$Html$text('Patrol debrief')
							])),
						A2(
						$elm$html$Html$ol,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('debrief-entries')
							]),
						A2(
							$elm$core$List$map,
							function (entry) {
								return A2(
									$elm$html$Html$li,
									_List_Nil,
									_List_fromArray(
										[
											$elm$html$Html$text(entry)
										]));
							},
							r.cR))
					])),
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('result-stats')
					]),
				A2(
					$elm$core$List$map,
					function (s) {
						return A2(
							$elm$html$Html$span,
							_List_Nil,
							_List_fromArray(
								[
									$elm$html$Html$text(s.hg),
									A2($elm$html$Html$br, _List_Nil, _List_Nil),
									$elm$html$Html$text(s.aA)
								]));
					},
					r.ea)),
				A2(
				$elm$html$Html$button,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('another-patrol'),
						$elm$html$Html$Attributes$class('start-button'),
						$elm$html$Html$Events$onClick($author$project$PatrolReport$AnotherPatrol)
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('ANOTHER PATROL ')
					]))
			]));
};
var $author$project$PatrolReport$reportOrder = _Platform_outgoingPort('reportOrder', $elm$json$Json$Encode$string);
var $author$project$PatrolReport$update = F2(
	function (msg, model) {
		if (!msg.$) {
			var r = msg.a;
			return _Utils_Tuple2(r, $elm$core$Platform$Cmd$none);
		} else {
			return _Utils_Tuple2(
				model,
				$author$project$PatrolReport$reportOrder('another'));
		}
	});
var $author$project$PatrolReport$reportReading = _Platform_incomingPort(
	'reportReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (captainOutcomes) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (debrief) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (captain) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (title) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (stats) {
											return A2(
												$elm$json$Json$Decode$andThen,
												function (stamp) {
													return A2(
														$elm$json$Json$Decode$andThen,
														function (medal) {
															return A2(
																$elm$json$Json$Decode$andThen,
																function (body) {
																	return $elm$json$Json$Decode$succeed(
																		{dI: body, cv: medal, d9: stamp, ea: stats, eb: title, kF: captain, cR: debrief, gp: captainOutcomes});
																},
																A2($elm$json$Json$Decode$field, 'body', $elm$json$Json$Decode$string));
														},
														A2(
															$elm$json$Json$Decode$field,
															'medal',
															$elm$json$Json$Decode$oneOf(
																_List_fromArray(
																	[
																		$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
																		A2($elm$json$Json$Decode$map, $elm$core$Maybe$Just, $elm$json$Json$Decode$string)
																	]))));
												},
												A2(
													$elm$json$Json$Decode$field,
													'stamp',
													$elm$json$Json$Decode$oneOf(
														_List_fromArray(
															[
																$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
																A2(
																$elm$json$Json$Decode$map,
																$elm$core$Maybe$Just,
																A2(
																	$elm$json$Json$Decode$andThen,
																	function (title) {
																		return A2(
																			$elm$json$Json$Decode$andThen,
																			function (angle) {
																				return $elm$json$Json$Decode$succeed(
																					{ha: angle, eb: title});
																			},
																			A2($elm$json$Json$Decode$field, 'angle', $elm$json$Json$Decode$float));
																	},
																	A2($elm$json$Json$Decode$field, 'title', $elm$json$Json$Decode$string)))
															]))));
										},
										A2(
											$elm$json$Json$Decode$field,
											'stats',
											$elm$json$Json$Decode$list(
												A2(
													$elm$json$Json$Decode$andThen,
													function (value) {
														return A2(
															$elm$json$Json$Decode$andThen,
															function (label) {
																return $elm$json$Json$Decode$succeed(
																	{hg: label, aA: value});
															},
															A2($elm$json$Json$Decode$field, 'label', $elm$json$Json$Decode$string));
													},
													A2($elm$json$Json$Decode$field, 'value', $elm$json$Json$Decode$string)))));
								},
								A2($elm$json$Json$Decode$field, 'title', $elm$json$Json$Decode$string));
						},
						A2($elm$json$Json$Decode$field, 'captain', $elm$json$Json$Decode$string));
				},
				A2(
					$elm$json$Json$Decode$field,
					'debrief',
					$elm$json$Json$Decode$list($elm$json$Json$Decode$string)));
		},
		A2(
			$elm$json$Json$Decode$field,
			'captainOutcomes',
			$elm$json$Json$Decode$list(
				A2(
					$elm$json$Json$Decode$andThen,
					function (partial) {
						return A2(
							$elm$json$Json$Decode$andThen,
							function (captain) {
								return A2(
									$elm$json$Json$Decode$andThen,
									function (won) {
										return $elm$json$Json$Decode$succeed(
											{j5: won, kF: captain, hW: partial});
									},
									A2($elm$json$Json$Decode$field, 'won', $elm$json$Json$Decode$bool));
							},
							A2($elm$json$Json$Decode$field, 'captain', $elm$json$Json$Decode$string));
					},
					A2($elm$json$Json$Decode$field, 'partial', $elm$json$Json$Decode$bool))))));
var $author$project$PatrolReport$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2(
				{dI: '', cv: $elm$core$Maybe$Nothing, d9: $elm$core$Maybe$Nothing, ea: _List_Nil, eb: '', kF: '', cR: _List_Nil, gp: _List_Nil},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$PatrolReport$view,
		kC: $author$project$PatrolReport$update,
		lf: function (_v1) {
			return $author$project$PatrolReport$reportReading($author$project$PatrolReport$Read);
		}
	});
var $author$project$MobileVitals$view = function (r) {
	return A2(
		$elm$html$Html$div,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$id('mobile-vitals'),
				$elm$html$Html$Attributes$class('mobile-vitals'),
				A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Essential vehicle status')
			]),
		_Utils_ap(
			A2(
				$elm$core$List$map,
				function (f) {
					return A2(
						$elm$html$Html$span,
						_List_Nil,
						_List_fromArray(
							[
								$elm$html$Html$text(f.hg + ' '),
								A2(
								$elm$html$Html$b,
								_List_fromArray(
									[
										$elm$html$Html$Attributes$classList(
										_List_fromArray(
											[
												_Utils_Tuple2('danger', f.cB)
											]))
									]),
								_List_fromArray(
									[
										$elm$html$Html$text(f.aA)
									]))
							]));
				},
				r.bE),
			A2(
				$elm$core$List$cons,
				A2(
					$elm$html$Html$span,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$classList(
							_List_fromArray(
								[
									_Utils_Tuple2('danger', r.aS.cB)
								]))
						]),
					_List_fromArray(
						[
							$elm$html$Html$text(r.aS.av)
						])),
				A2(
					$elm$core$Maybe$withDefault,
					_List_Nil,
					A2(
						$elm$core$Maybe$map,
						function (s) {
							return _List_fromArray(
								[
									A2(
									$elm$html$Html$b,
									_List_fromArray(
										[
											$elm$html$Html$Attributes$classList(
											_List_fromArray(
												[
													_Utils_Tuple2('danger', s.cB)
												]))
										]),
									_List_fromArray(
										[
											$elm$html$Html$text(s.av)
										]))
								]);
						},
						r.iQ)))));
};
var $author$project$MobileVitals$describe = function (r) {
	var rounded = function (n) {
		return $elm$core$String$fromInt(
			$elm$core$Basics$round(n));
	};
	var sounding = function (label) {
		return {
			av: label + (' ' + (rounded(r.dX) + 'm')),
			cB: r.dX < 10
		};
	};
	return r.bb ? {
		bE: _List_fromArray(
			[
				{
				hg: 'ROV',
				aA: rounded(r.jl) + '%',
				cB: r.jl < 15
			},
				{
				hg: 'Hull',
				aA: rounded(r.iB),
				cB: false
			},
				{
				hg: 'Link',
				aA: rounded(r.bf) + '/100m',
				cB: false
			}
			]),
		aS: sounding('Bottom'),
		iQ: $elm$core$Maybe$Nothing
	} : {
		bE: _List_fromArray(
			[
				{
				hg: 'H',
				aA: rounded(r.gX),
				cB: r.gX < 45
			},
				{
				hg: 'Bat',
				aA: rounded(r.ev),
				cB: r.ev < 20
			},
				{
				hg: 'O₂',
				aA: rounded(r.hB),
				cB: r.hB < 20
			}
			]),
		aS: sounding('Keel'),
		iQ: A2(
			$elm$core$Maybe$map,
			function (s) {
				return {
					av: s.hg + (' ' + (rounded(s.d6) + '%')),
					cB: s.d6 > 40
				};
			},
			r.iQ)
	};
};
var $author$project$MobileVitals$vitalsReading = _Platform_incomingPort(
	'vitalsReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (droneBattery) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (suspicion) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (droneHull) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (battery) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (oxygen) {
											return A2(
												$elm$json$Json$Decode$andThen,
												function (below) {
													return A2(
														$elm$json$Json$Decode$andThen,
														function (link) {
															return A2(
																$elm$json$Json$Decode$andThen,
																function (hull) {
																	return A2(
																		$elm$json$Json$Decode$andThen,
																		function (rov) {
																			return $elm$json$Json$Decode$succeed(
																				{bb: rov, gX: hull, bf: link, dX: below, hB: oxygen, ev: battery, iB: droneHull, iQ: suspicion, jl: droneBattery});
																		},
																		A2($elm$json$Json$Decode$field, 'rov', $elm$json$Json$Decode$bool));
																},
																A2($elm$json$Json$Decode$field, 'hull', $elm$json$Json$Decode$float));
														},
														A2($elm$json$Json$Decode$field, 'link', $elm$json$Json$Decode$float));
												},
												A2($elm$json$Json$Decode$field, 'below', $elm$json$Json$Decode$float));
										},
										A2($elm$json$Json$Decode$field, 'oxygen', $elm$json$Json$Decode$float));
								},
								A2($elm$json$Json$Decode$field, 'battery', $elm$json$Json$Decode$float));
						},
						A2($elm$json$Json$Decode$field, 'droneHull', $elm$json$Json$Decode$float));
				},
				A2(
					$elm$json$Json$Decode$field,
					'suspicion',
					$elm$json$Json$Decode$oneOf(
						_List_fromArray(
							[
								$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
								A2(
								$elm$json$Json$Decode$map,
								$elm$core$Maybe$Just,
								A2(
									$elm$json$Json$Decode$andThen,
									function (score) {
										return A2(
											$elm$json$Json$Decode$andThen,
											function (label) {
												return $elm$json$Json$Decode$succeed(
													{hg: label, d6: score});
											},
											A2($elm$json$Json$Decode$field, 'label', $elm$json$Json$Decode$string));
									},
									A2($elm$json$Json$Decode$field, 'score', $elm$json$Json$Decode$float)))
							]))));
		},
		A2($elm$json$Json$Decode$field, 'droneBattery', $elm$json$Json$Decode$float)));
var $author$project$MobileVitals$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2(
				{
					bE: _List_Nil,
					aS: {av: '', cB: false},
					iQ: $elm$core$Maybe$Nothing
				},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$MobileVitals$view,
		kC: F2(
			function (reading, _v1) {
				return _Utils_Tuple2(
					$author$project$MobileVitals$describe(reading),
					$elm$core$Platform$Cmd$none);
			}),
		lf: function (_v2) {
			return $author$project$MobileVitals$vitalsReading($elm$core$Basics$identity);
		}
	});
var $author$project$MobileFooter$Read = function (a) {
	return {$: 0, a: a};
};
var $author$project$MobileFooter$Time = {$: 3};
var $author$project$MobileFooter$Boat = 2;
var $author$project$MobileFooter$Mission = 0;
var $author$project$MobileFooter$Contacts = 1;
var $author$project$MobileFooter$tabs = _List_fromArray(
	[
		_Utils_Tuple2(0, 'MISSION'),
		_Utils_Tuple2(1, 'CONTACTS'),
		_Utils_Tuple2(2, 'SUB')
	]);
var $author$project$MobileFooter$Toggle = function (a) {
	return {$: 2, a: a};
};
var $author$project$MobileFooter$drawerKey = function (drawer) {
	switch (drawer) {
		case 0:
			return 'mission';
		case 1:
			return 'contacts';
		case 2:
			return 'boat';
		default:
			return 'recon';
	}
};
var $author$project$MobileFooter$view = function (model) {
	var r = model.O;
	return A2(
		$elm$html$Html$div,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$class('mobile-footer-actions')
			]),
		_Utils_ap(
			A2(
				$elm$core$List$map,
				function (_v0) {
					var panel = _v0.a;
					var label = _v0.b;
					return A2(
						$elm$html$Html$button,
						_List_fromArray(
							[
								A2(
								$elm$html$Html$Attributes$attribute,
								'data-panel',
								$author$project$MobileFooter$drawerKey(panel)),
								A2(
								$elm$html$Html$Attributes$attribute,
								'aria-expanded',
								_Utils_eq(
									model.aC,
									$elm$core$Maybe$Just(panel)) ? 'true' : 'false'),
								$elm$html$Html$Events$onClick(
								$author$project$MobileFooter$Toggle(panel))
							]),
						_List_fromArray(
							[
								$elm$html$Html$text(label)
							]));
				},
				$author$project$MobileFooter$tabs),
			_List_fromArray(
				[
					A2(
					$elm$html$Html$button,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('mobile-time'),
							A2($elm$html$Html$Attributes$attribute, 'data-time', '1'),
							A2(
							$elm$html$Html$Attributes$attribute,
							'aria-label',
							'Time compression ' + ($elm$core$String$fromInt(r.bg) + ' times')),
							$elm$html$Html$Attributes$classList(
							_List_fromArray(
								[
									_Utils_Tuple2('active', r.bg === 1)
								])),
							$elm$html$Html$Attributes$disabled(!r.fQ),
							$elm$html$Html$Events$onClick($author$project$MobileFooter$Time)
						]),
					_List_fromArray(
						[
							$elm$html$Html$text(
							$elm$core$String$fromInt(r.bg) + '×')
						]))
				])));
};
var $author$project$MobileFooter$Recon = 3;
var $author$project$MobileFooter$mobileDrawerChanged = _Platform_outgoingPort(
	'mobileDrawerChanged',
	function ($) {
		return A3($elm$core$Maybe$destruct, $elm$json$Json$Encode$null, $elm$json$Json$Encode$string, $);
	});
var $author$project$MobileFooter$changeDrawer = F2(
	function (next, model) {
		return _Utils_eq(next, model.aC) ? _Utils_Tuple2(model, $elm$core$Platform$Cmd$none) : _Utils_Tuple2(
			_Utils_update(
				model,
				{aC: next}),
			$author$project$MobileFooter$mobileDrawerChanged(
				A2($elm$core$Maybe$map, $author$project$MobileFooter$drawerKey, next)));
	});
var $author$project$MobileFooter$mobileTimeStep = _Platform_outgoingPort(
	'mobileTimeStep',
	function ($) {
		return $elm$json$Json$Encode$null;
	});
var $author$project$MobileFooter$update = F2(
	function (msg, model) {
		switch (msg.$) {
			case 0:
				var r = msg.a;
				return _Utils_Tuple2(
					_Utils_update(
						model,
						{O: r}),
					$elm$core$Platform$Cmd$none);
			case 1:
				var requested = msg.a;
				if (requested.$ === 1) {
					return A2($author$project$MobileFooter$changeDrawer, $elm$core$Maybe$Nothing, model);
				} else {
					var name = requested.a;
					return _Utils_eq(
						name,
						$author$project$MobileFooter$drawerKey(3)) ? A2(
						$author$project$MobileFooter$changeDrawer,
						$elm$core$Maybe$Just(3),
						model) : _Utils_Tuple2(model, $elm$core$Platform$Cmd$none);
				}
			case 2:
				var panel = msg.a;
				return _Utils_eq(
					model.aC,
					$elm$core$Maybe$Just(panel)) ? A2($author$project$MobileFooter$changeDrawer, $elm$core$Maybe$Nothing, model) : A2(
					$author$project$MobileFooter$changeDrawer,
					$elm$core$Maybe$Just(panel),
					model);
			default:
				return _Utils_Tuple2(
					model,
					$author$project$MobileFooter$mobileTimeStep(0));
		}
	});
var $author$project$MobileFooter$SetDrawer = function (a) {
	return {$: 1, a: a};
};
var $author$project$MobileFooter$mobileDrawerRequest = _Platform_incomingPort(
	'mobileDrawerRequest',
	$elm$json$Json$Decode$oneOf(
		_List_fromArray(
			[
				$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
				A2($elm$json$Json$Decode$map, $elm$core$Maybe$Just, $elm$json$Json$Decode$string)
			])));
var $author$project$MobileFooter$mobileFooterReading = _Platform_incomingPort(
	'mobileFooterReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (timeEnabled) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (rate) {
					return $elm$json$Json$Decode$succeed(
						{bg: rate, fQ: timeEnabled});
				},
				A2($elm$json$Json$Decode$field, 'rate', $elm$json$Json$Decode$int));
		},
		A2($elm$json$Json$Decode$field, 'timeEnabled', $elm$json$Json$Decode$bool)));
var $author$project$MobileFooter$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2(
				{
					aC: $elm$core$Maybe$Nothing,
					O: {bg: 1, fQ: false}
				},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$MobileFooter$view,
		kC: $author$project$MobileFooter$update,
		lf: function (_v1) {
			return $elm$core$Platform$Sub$batch(
				_List_fromArray(
					[
						$author$project$MobileFooter$mobileFooterReading($author$project$MobileFooter$Read),
						$author$project$MobileFooter$mobileDrawerRequest($author$project$MobileFooter$SetDrawer)
					]));
		}
	});
var $elm$html$Html$h1 = _VirtualDom_node('h1');
var $author$project$MissionBlock$summary = function (r) {
	return r.ak ? _List_fromArray(
		[
			$elm$html$Html$text('Your work is done. Bring everyone home.')
		]) : _List_fromArray(
		[
			$elm$html$Html$text(r.km)
		]);
};
var $author$project$MissionBlock$original = {km: '', ei: false, bA: false, ak: false, dt: 'A quiet observation', du: 'RECONNAISSANCE', b2: '2.3 km southwest', a6: 'Capture 2 merchant silhouettes', a7: 'PHOTOGRAPH THE CONVOY', ba: '0/2'};
var $author$project$MissionBlock$progress = function (r) {
	return r.ak ? '✓' : r.ba;
};
var $author$project$MissionBlock$Words = function (a) {
	return {$: 0, a: a};
};
var $author$project$MissionBlock$LineBreak = {$: 1};
var $author$project$MissionBlock$breakBefore = F2(
	function (word, pieces) {
		if (!pieces.b) {
			return _List_Nil;
		} else {
			if (!pieces.a.$) {
				var _v1 = pieces.a;
				var words = _v1.a;
				var rest = pieces.b;
				var _v2 = A2($elm$core$String$indexes, word, words);
				if (_v2.b) {
					var at = _v2.a;
					return A2(
						$elm$core$List$cons,
						$author$project$MissionBlock$Words(
							A2($elm$core$String$left, at, words)),
						A2(
							$elm$core$List$cons,
							$author$project$MissionBlock$LineBreak,
							A2(
								$elm$core$List$cons,
								$author$project$MissionBlock$Words(
									word + ('.' + A2(
										$elm$core$String$dropLeft,
										at + $elm$core$String$length(word),
										words))),
								rest)));
				} else {
					return A2(
						$elm$core$List$cons,
						$author$project$MissionBlock$Words(words),
						A2($author$project$MissionBlock$breakBefore, word, rest));
				}
			} else {
				var _v3 = pieces.a;
				var rest = pieces.b;
				return A2(
					$elm$core$List$cons,
					$author$project$MissionBlock$LineBreak,
					A2($author$project$MissionBlock$breakBefore, word, rest));
			}
		}
	});
var $author$project$MissionBlock$closingWords = _List_fromArray(
	['observation', 'home', 'through']);
var $author$project$MissionBlock$titleLines = function (name) {
	return A2(
		$elm$core$List$map,
		function (piece) {
			if (!piece.$) {
				var words = piece.a;
				return $elm$html$Html$text(words);
			} else {
				return A2($elm$html$Html$br, _List_Nil, _List_Nil);
			}
		},
		A3(
			$elm$core$List$foldl,
			$author$project$MissionBlock$breakBefore,
			_List_fromArray(
				[
					$author$project$MissionBlock$Words(name)
				]),
			$author$project$MissionBlock$closingWords));
};
var $author$project$MissionBlock$objectiveText = function (r) {
	return r.bA ? 'Request 0 m and wait until surfaced' : (r.ak ? 'Reach the green circle and surface' : r.a6);
};
var $author$project$MissionBlock$objectiveLabel = function (r) {
	return r.bA ? 'SURFACE FOR PICKUP' : (r.ak ? 'RETURN TO EXTRACTION' : r.a7);
};
var $author$project$MissionBlock$view = function (reading) {
	var r = A2($elm$core$Maybe$withDefault, $author$project$MissionBlock$original, reading);
	return A2(
		$elm$html$Html$section,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$class('mission-block')
			]),
		_List_fromArray(
			[
				A2(
				$elm$html$Html$span,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('eyebrow'),
						$elm$html$Html$Attributes$id('mission-type')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text(r.du)
					])),
				A2(
				$elm$html$Html$h1,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('mission-name')
					]),
				function () {
					if (reading.$ === 1) {
						return _List_fromArray(
							[
								$elm$html$Html$text('A quiet'),
								A2($elm$html$Html$br, _List_Nil, _List_Nil),
								$elm$html$Html$text('observation.')
							]);
					} else {
						return $author$project$MissionBlock$titleLines(r.dt);
					}
				}()),
				A2(
				$elm$html$Html$p,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('mission-desc')
					]),
				function () {
					if (reading.$ === 1) {
						return _List_fromArray(
							[
								$elm$html$Html$text('Listen first. Look carefully.'),
								A2($elm$html$Html$br, _List_Nil, _List_Nil),
								$elm$html$Html$text('Leave no trace.')
							]);
					} else {
						return $author$project$MissionBlock$summary(r);
					}
				}()),
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('objective')
					]),
				_List_fromArray(
					[
						A2(
						$elm$html$Html$span,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$class('objective-mark')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text('◇')
							])),
						A2(
						$elm$html$Html$div,
						_List_Nil,
						_List_fromArray(
							[
								A2(
								$elm$html$Html$b,
								_List_fromArray(
									[
										$elm$html$Html$Attributes$id('objective-label')
									]),
								_List_fromArray(
									[
										$elm$html$Html$text(
										$author$project$MissionBlock$objectiveLabel(r))
									])),
								A2(
								$elm$html$Html$p,
								_List_fromArray(
									[
										$elm$html$Html$Attributes$id('objective-text')
									]),
								_List_fromArray(
									[
										$elm$html$Html$text(
										$author$project$MissionBlock$objectiveText(r))
									]))
							])),
						A2(
						$elm$html$Html$span,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('progress')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text(
								$author$project$MissionBlock$progress(r))
							]))
					])),
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('extraction'),
						$elm$html$Html$Attributes$hidden(
						r.ei || $elm$core$String$isEmpty(r.b2))
					]),
				_List_fromArray(
					[
						A2(
						$elm$html$Html$span,
						_List_Nil,
						_List_fromArray(
							[
								$elm$html$Html$text('↙')
							])),
						A2(
						$elm$html$Html$p,
						_List_Nil,
						_List_fromArray(
							[
								$elm$html$Html$text('Then surface at extraction'),
								A2($elm$html$Html$br, _List_Nil, _List_Nil),
								A2(
								$elm$html$Html$b,
								_List_fromArray(
									[
										$elm$html$Html$Attributes$id('home-distance')
									]),
								_List_fromArray(
									[
										$elm$html$Html$text(r.b2)
									]))
							]))
					]))
			]));
};
var $author$project$MissionBlock$describe = function (r) {
	var mission = A2(
		$elm$core$Maybe$map,
		$author$project$PatrolMission$briefing,
		$author$project$PatrolMission$fromId(r.hT));
	var detail = F2(
		function (field, fallback) {
			return A2(
				$elm$core$Maybe$withDefault,
				fallback,
				A2($elm$core$Maybe$map, field, mission));
		});
	var ambush = r.hT === 'honeypot';
	return {
		km: A2(
			detail,
			function ($) {
				return $.km;
			},
			''),
		ei: r.ei,
		bA: (!ambush) && ((r.fr || A2(
			$elm$core$List$member,
			r.hT,
			_List_fromArray(
				['intercept', 'seek-and-destroy', 'big-kahuna']))) && (r.$8 < 400)),
		ak: (!ambush) && (r.fr && (!A2(
			$elm$core$List$member,
			r.hT,
			_List_fromArray(
				['tiebreaker', 'seek-and-destroy-sub', 'seek-and-destroy', 'intercept', 'big-kahuna'])))),
		dt: A2(
			detail,
			function ($) {
				return $.cn;
			},
			'Unknown mission'),
		du: A2(
			detail,
			function ($) {
				return $.kM;
			},
			''),
		b2: ambush ? '' : (((r.hT === 'tiebreaker') && (!r.fr)) ? 'Awaiting fleet clearance' : (A2($author$project$Sim$Text$toFixed, 1, r.$8 / 1000) + (' km · ' + ($author$project$UiText$compass(r.kE) + '°')))),
		a6: r.a6,
		a7: r.a7,
		ba: r.ba
	};
};
var $author$project$MissionBlock$missionReading = _Platform_incomingPort(
	'missionReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (objectiveProgress) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (objectiveLabel) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (objectiveText) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (extracting) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (distance) {
											return A2(
												$elm$json$Json$Decode$andThen,
												function (mission) {
													return A2(
														$elm$json$Json$Decode$andThen,
														function (bearing) {
															return A2(
																$elm$json$Json$Decode$andThen,
																function (convoy) {
																	return $elm$json$Json$Decode$succeed(
																		{ei: convoy, kE: bearing, hT: mission, $8: distance, fr: extracting, a6: objectiveText, a7: objectiveLabel, ba: objectiveProgress});
																},
																A2($elm$json$Json$Decode$field, 'convoy', $elm$json$Json$Decode$bool));
														},
														A2($elm$json$Json$Decode$field, 'bearing', $elm$json$Json$Decode$float));
												},
												A2($elm$json$Json$Decode$field, 'mission', $elm$json$Json$Decode$string));
										},
										A2($elm$json$Json$Decode$field, 'distance', $elm$json$Json$Decode$float));
								},
								A2($elm$json$Json$Decode$field, 'extracting', $elm$json$Json$Decode$bool));
						},
						A2($elm$json$Json$Decode$field, 'objectiveText', $elm$json$Json$Decode$string));
				},
				A2($elm$json$Json$Decode$field, 'objectiveLabel', $elm$json$Json$Decode$string));
		},
		A2($elm$json$Json$Decode$field, 'objectiveProgress', $elm$json$Json$Decode$string)));
var $author$project$MissionBlock$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2($elm$core$Maybe$Nothing, $elm$core$Platform$Cmd$none);
		},
		kb: $author$project$MissionBlock$view,
		kC: F2(
			function (reading, _v1) {
				return _Utils_Tuple2(
					$elm$core$Maybe$Just(
						$author$project$MissionBlock$describe(reading)),
					$elm$core$Platform$Cmd$none);
			}),
		lf: function (_v2) {
			return $author$project$MissionBlock$missionReading($elm$core$Basics$identity);
		}
	});
var $author$project$FooterStatus$describe = function (r) {
	return {
		g1: r.g1,
		dV: r.dV,
		e5: $elm$core$String$toUpper(r.iQ) + (' ' + ($elm$core$String$fromInt(
			$elm$core$Basics$round(r.dV)) + '%')),
		ff: 'SELF NOISE ' + ($elm$core$String$fromInt(
			$elm$core$Basics$round(r.kh)) + ' dB'),
		f3: 'KEEL CLEARANCE ' + ($elm$core$String$fromInt(
			$elm$core$Basics$round(r.aj)) + ' m')
	};
};
var $author$project$FooterStatus$alertColor = function (r) {
	return (r.dV > 30) ? 'var(--red)' : 'var(--green)';
};
var $author$project$FooterStatus$view = function (reading) {
	if (reading.$ === 1) {
		return A2(
			$elm$html$Html$div,
			_List_Nil,
			_List_fromArray(
				[
					A2(
					$elm$html$Html$span,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('alert-dot'),
							$elm$html$Html$Attributes$class('status-light')
						]),
					_List_Nil),
					$elm$html$Html$text(' '),
					A2(
					$elm$html$Html$b,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('alert-label')
						]),
					_List_fromArray(
						[
							$elm$html$Html$text('UNDETECTED')
						])),
					A2(
					$elm$html$Html$span,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$class('footer-rule')
						]),
					_List_Nil),
					A2(
					$elm$html$Html$span,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('noise-value')
						]),
					_List_fromArray(
						[
							$elm$html$Html$text('SELF NOISE 14 dB')
						])),
					A2(
					$elm$html$Html$span,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$class('footer-rule')
						]),
					_List_Nil),
					A2(
					$elm$html$Html$span,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('clearance')
						]),
					_List_fromArray(
						[
							$elm$html$Html$text('KEEL CLEARANCE 218 m')
						]))
				]));
	} else {
		var raw = reading.a;
		var r = $author$project$FooterStatus$describe(raw);
		return A2(
			$elm$html$Html$div,
			_List_Nil,
			_List_fromArray(
				[
					A2(
					$elm$html$Html$span,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('alert-dot'),
							$elm$html$Html$Attributes$class('status-light'),
							$elm$html$Html$Attributes$hidden(!r.g1),
							A2(
							$elm$html$Html$Attributes$style,
							'background',
							$author$project$FooterStatus$alertColor(r))
						]),
					_List_Nil),
					$elm$html$Html$text(' '),
					A2(
					$elm$html$Html$b,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('alert-label'),
							$elm$html$Html$Attributes$hidden(!r.g1),
							A2(
							$elm$html$Html$Attributes$style,
							'color',
							$author$project$FooterStatus$alertColor(r))
						]),
					_List_fromArray(
						[
							$elm$html$Html$text(r.e5)
						])),
					A2(
					$elm$html$Html$span,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$class('footer-rule')
						]),
					_List_Nil),
					A2(
					$elm$html$Html$span,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('noise-value')
						]),
					_List_fromArray(
						[
							$elm$html$Html$text(r.ff)
						])),
					A2(
					$elm$html$Html$span,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$class('footer-rule')
						]),
					_List_Nil),
					A2(
					$elm$html$Html$span,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('clearance')
						]),
					_List_fromArray(
						[
							$elm$html$Html$text(r.f3)
						]))
				]));
	}
};
var $author$project$FooterStatus$footerReading = _Platform_incomingPort(
	'footerReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (suspicion) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (belowKeel) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (noise) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (alert) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (show) {
											return $elm$json$Json$Decode$succeed(
												{g1: show, dV: alert, kh: noise, aj: belowKeel, iQ: suspicion});
										},
										A2($elm$json$Json$Decode$field, 'show', $elm$json$Json$Decode$bool));
								},
								A2($elm$json$Json$Decode$field, 'alert', $elm$json$Json$Decode$float));
						},
						A2($elm$json$Json$Decode$field, 'noise', $elm$json$Json$Decode$float));
				},
				A2($elm$json$Json$Decode$field, 'belowKeel', $elm$json$Json$Decode$float));
		},
		A2($elm$json$Json$Decode$field, 'suspicion', $elm$json$Json$Decode$string)));
var $author$project$FooterStatus$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2($elm$core$Maybe$Nothing, $elm$core$Platform$Cmd$none);
		},
		kb: $author$project$FooterStatus$view,
		kC: F2(
			function (reading, _v1) {
				return _Utils_Tuple2(
					$elm$core$Maybe$Just(reading),
					$elm$core$Platform$Cmd$none);
			}),
		lf: function (_v2) {
			return $author$project$FooterStatus$footerReading($elm$core$Basics$identity);
		}
	});
var $author$project$CaptainEntry$Read = function (a) {
	return {$: 0, a: a};
};
var $author$project$TypedField$init = {p: 0, br: $elm$core$Maybe$Nothing, bF: false};
var $author$project$CaptainEntry$Typed = function (a) {
	return {$: 4, a: a};
};
var $author$project$TypedField$shown = F2(
	function (pageText, field) {
		return A2($elm$core$Maybe$withDefault, pageText, field.br);
	});
var $elm$html$Html$Events$onBlur = function (msg) {
	return A2(
		$elm$html$Html$Events$on,
		'blur',
		$elm$json$Json$Decode$succeed(msg));
};
var $author$project$CaptainEntry$Blurred = {$: 3};
var $author$project$CaptainService$Display = F4(
	function (record, stars, fleet, roster) {
		return {kf: fleet, kp: stars, kw: record, ky: roster};
	});
var $author$project$CaptainEntry$Focused = {$: 2};
var $elm$html$Html$Events$onFocus = function (msg) {
	return A2(
		$elm$html$Html$Events$on,
		'focus',
		$elm$json$Json$Decode$succeed(msg));
};
var $author$project$CaptainService$counts = function (totals) {
	return $elm$core$String$fromInt(totals.bS) + (' completed · ' + ($elm$core$String$fromInt(totals.bU) + (' succeeded' + (((totals.hW > 0) ? (' · ' + ($elm$core$String$fromInt(totals.hW) + ' partial')) : '') + (' · ' + ($elm$core$String$fromInt(totals.cF) + ' failed'))))));
};
var $author$project$CaptainService$forCaptain = F2(
	function (name, records) {
		return A2(
			$elm$core$Maybe$withDefault,
			$author$project$CaptainService$zero,
			A2(
				$elm$core$Dict$get,
				$elm$core$String$toLower(name),
				records.bN));
	});
var $author$project$CaptainService$describe = F2(
	function (name, records) {
		var totals = A2($author$project$CaptainService$forCaptain, name, records);
		return {
			kf: 'All captains · ' + $author$project$CaptainService$counts(records.kf),
			kp: A2(
				$elm$core$Maybe$withDefault,
				'First service star at 5 successes.',
				$author$project$CaptainService$starLabel(totals)),
			kw: 'Captain ' + (name + (' · ' + $author$project$CaptainService$counts(totals))),
			ky: $elm$core$List$reverse(records.b9)
		};
	});
var $elm$html$Html$Attributes$maxlength = function (n) {
	return A2(
		_VirtualDom_attribute,
		'maxlength',
		$elm$core$String$fromInt(n));
};
var $elm$html$Html$Attributes$spellcheck = $elm$html$Html$Attributes$boolProperty('spellcheck');
var $elm$html$Html$Attributes$placeholder = $elm$html$Html$Attributes$stringProperty('placeholder');
var $author$project$CaptainEntry$view = function (model) {
	var r = model.O;
	var display = $elm$core$String$isEmpty(r.cn) ? A4($author$project$CaptainService$Display, '', '', '', _List_Nil) : A2($author$project$CaptainService$describe, r.cn, model.cZ);
	return A2(
		$elm$html$Html$section,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$class('captain-entry')
			]),
		_List_fromArray(
			[
				A2(
				$elm$html$Html$label,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$for('captain-name')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('Commanding officer')
					])),
				A2(
				$elm$html$Html$div,
				_List_Nil,
				_List_fromArray(
					[
						A2(
						$elm$html$Html$b,
						_List_Nil,
						_List_fromArray(
							[
								$elm$html$Html$text('Captain')
							])),
						A2(
						$elm$html$Html$input,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('captain-name'),
								$elm$html$Html$Attributes$maxlength(48),
								A2($elm$html$Html$Attributes$attribute, 'list', 'captain-roster'),
								A2($elm$html$Html$Attributes$attribute, 'autocomplete', 'off'),
								$elm$html$Html$Attributes$spellcheck(false),
								$elm$html$Html$Attributes$placeholder(r.fM),
								$elm$html$Html$Attributes$value(
								A2($author$project$TypedField$shown, r.av, model.i)),
								$elm$html$Html$Events$onFocus($author$project$CaptainEntry$Focused),
								$elm$html$Html$Events$onBlur($author$project$CaptainEntry$Blurred),
								$elm$html$Html$Events$onInput($author$project$CaptainEntry$Typed)
							]),
						_List_Nil),
						A3(
						$elm$html$Html$node,
						'datalist',
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('captain-roster')
							]),
						A2(
							$elm$core$List$map,
							function (name) {
								return A2(
									$elm$html$Html$option,
									_List_fromArray(
										[
											$elm$html$Html$Attributes$value(name)
										]),
									_List_fromArray(
										[
											$elm$html$Html$text(name)
										]));
							},
							display.ky))
					])),
				A2(
				$elm$html$Html$small,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('captain-record')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text(display.kw)
					])),
				A2(
				$elm$html$Html$small,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('captain-stars')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text(display.kp)
					])),
				A2(
				$elm$html$Html$small,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('fleet-record')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text(display.kf)
					]))
			]));
};
var $author$project$TypedField$read = F2(
	function (handled, field) {
		return ((!field.bF) && (_Utils_cmp(handled, field.p) > -1)) ? _Utils_update(
			field,
			{br: $elm$core$Maybe$Nothing}) : field;
	});
var $author$project$TypedField$blur = F2(
	function (handled, field) {
		return A2(
			$author$project$TypedField$read,
			handled,
			_Utils_update(
				field,
				{bF: false}));
	});
var $author$project$TypedField$focus = function (field) {
	return _Utils_update(
		field,
		{bF: true});
};
var $author$project$TypedField$typed = F2(
	function (text, field) {
		return _Utils_update(
			field,
			{
				p: field.p + 1,
				br: $elm$core$Maybe$Just(text)
			});
	});
var $author$project$CaptainEntry$captainTyped = _Platform_outgoingPort(
	'captainTyped',
	function ($) {
		return $elm$json$Json$Encode$object(
			_List_fromArray(
				[
					_Utils_Tuple2(
					'seq',
					$elm$json$Json$Encode$int($.p)),
					_Utils_Tuple2(
					'text',
					$elm$json$Json$Encode$string($.av))
				]));
	});
var $author$project$CaptainService$Records = F3(
	function (fleet, captains, reversedNames) {
		return {kf: fleet, bN: captains, b9: reversedNames};
	});
var $author$project$CaptainService$fromOutcomes = A2(
	$elm$core$List$foldl,
	F2(
		function (outcome, records) {
			var key = $elm$core$String$toLower(outcome.kF);
			var prior = A2($elm$core$Dict$get, key, records.bN);
			return {
				kf: A2($author$project$CaptainService$addOutcome, outcome, records.kf),
				bN: A3(
					$elm$core$Dict$insert,
					key,
					A2(
						$author$project$CaptainService$addOutcome,
						outcome,
						A2($elm$core$Maybe$withDefault, $author$project$CaptainService$zero, prior)),
					records.bN),
				b9: function () {
					if (!prior.$) {
						return records.b9;
					} else {
						return A2($elm$core$List$cons, outcome.kF, records.b9);
					}
				}()
			};
		}),
	A3($author$project$CaptainService$Records, $author$project$CaptainService$zero, $elm$core$Dict$empty, _List_Nil));
var $author$project$CaptainEntry$update = F2(
	function (msg, model) {
		switch (msg.$) {
			case 0:
				var r = msg.a;
				return _Utils_Tuple2(
					_Utils_update(
						model,
						{
							i: A2($author$project$TypedField$read, r.hO, model.i),
							O: r
						}),
					$elm$core$Platform$Cmd$none);
			case 1:
				var rows = msg.a;
				return _Utils_Tuple2(
					_Utils_update(
						model,
						{
							cZ: $author$project$CaptainService$fromOutcomes(rows)
						}),
					$elm$core$Platform$Cmd$none);
			case 2:
				return _Utils_Tuple2(
					_Utils_update(
						model,
						{
							i: $author$project$TypedField$focus(model.i)
						}),
					$elm$core$Platform$Cmd$none);
			case 3:
				return _Utils_Tuple2(
					_Utils_update(
						model,
						{
							i: A2($author$project$TypedField$blur, model.O.hO, model.i)
						}),
					$elm$core$Platform$Cmd$none);
			default:
				var name = msg.a;
				var field = A2($author$project$TypedField$typed, name, model.i);
				return _Utils_Tuple2(
					_Utils_update(
						model,
						{i: field}),
					$author$project$CaptainEntry$captainTyped(
						{p: field.p, av: name}));
		}
	});
var $author$project$CaptainEntry$Outcomes = function (a) {
	return {$: 1, a: a};
};
var $author$project$CaptainEntry$captainReading = _Platform_incomingPort(
	'captainReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (placeholder) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (handled) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (text) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (name) {
									return $elm$json$Json$Decode$succeed(
										{cn: name, av: text, hO: handled, fM: placeholder});
								},
								A2($elm$json$Json$Decode$field, 'name', $elm$json$Json$Decode$string));
						},
						A2($elm$json$Json$Decode$field, 'text', $elm$json$Json$Decode$string));
				},
				A2($elm$json$Json$Decode$field, 'handled', $elm$json$Json$Decode$int));
		},
		A2($elm$json$Json$Decode$field, 'placeholder', $elm$json$Json$Decode$string)));
var $author$project$CaptainEntry$captainOutcomes = _Platform_incomingPort(
	'captainOutcomes',
	$elm$json$Json$Decode$list(
		A2(
			$elm$json$Json$Decode$andThen,
			function (partial) {
				return A2(
					$elm$json$Json$Decode$andThen,
					function (captain) {
						return A2(
							$elm$json$Json$Decode$andThen,
							function (won) {
								return $elm$json$Json$Decode$succeed(
									{j5: won, kF: captain, hW: partial});
							},
							A2($elm$json$Json$Decode$field, 'won', $elm$json$Json$Decode$bool));
					},
					A2($elm$json$Json$Decode$field, 'captain', $elm$json$Json$Decode$string));
			},
			A2($elm$json$Json$Decode$field, 'partial', $elm$json$Json$Decode$bool))));
var $author$project$CaptainEntry$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2(
				{
					i: $author$project$TypedField$init,
					O: {cn: '', av: '', hO: 0, fM: ''},
					cZ: $author$project$CaptainService$fromOutcomes(_List_Nil)
				},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$CaptainEntry$view,
		kC: $author$project$CaptainEntry$update,
		lf: function (_v1) {
			return $elm$core$Platform$Sub$batch(
				_List_fromArray(
					[
						$author$project$CaptainEntry$captainReading($author$project$CaptainEntry$Read),
						$author$project$CaptainEntry$captainOutcomes($author$project$CaptainEntry$Outcomes)
					]));
		}
	});
var $author$project$StatusLines$Read = function (a) {
	return {$: 0, a: a};
};
var $author$project$StatusLines$hints = function (m) {
	return (m.aM === '') ? _List_Nil : _List_fromArray(
		[
			A2(
			$elm$html$Html$span,
			_List_fromArray(
				[
					$elm$html$Html$Attributes$class('key-only')
				]),
			_List_fromArray(
				[
					$elm$html$Html$text(m.aM)
				])),
			A2(
			$elm$html$Html$span,
			_List_fromArray(
				[
					$elm$html$Html$Attributes$class('touch-hint')
				]),
			_List_fromArray(
				[
					$elm$html$Html$text(m.aY)
				]))
		]);
};
var $author$project$Sim$Math$clamp = F3(
	function (low, high, value) {
		return A2(
			$author$project$Sim$Math$max,
			low,
			A2($author$project$Sim$Math$min, high, value));
	});
var $author$project$Sim$PowerPlant$fullTravel = function (lever) {
	return (lever < 0) ? 4 : 17;
};
var $author$project$Sim$PowerPlant$throttlePercent = function (order) {
	return A2(
		$elm$core$Maybe$withDefault,
		0,
		A2(
			$elm$core$Maybe$map,
			A2($author$project$Sim$Math$clamp, -100, 100),
			A2(
				$author$project$Sim$Finite$ratio,
				order * 100,
				$author$project$Sim$PowerPlant$fullTravel(order))));
};
var $author$project$StatusLines$helmText = function (r) {
	return 'HDG ' + ($author$project$UiText$compass(r.kI) + ('° → ' + ($author$project$UiText$compass(r.lg) + ('° · DEPTH ' + ($elm$core$String$fromInt(
		$elm$core$Basics$round(r.kd)) + (' → ' + ($elm$core$String$fromInt(
		$elm$core$Basics$round(r.k8)) + (' m · SPEED ' + (A2($author$project$Sim$Text$toFixed, 1, r.ko) + (' kn · THR ' + ($elm$core$String$fromInt(
		$elm$core$Basics$round(
			$author$project$Sim$PowerPlant$throttlePercent(r.k9))) + '%')))))))))));
};
var $author$project$StatusLines$pauseText = function (r) {
	var verb = r.aF ? 'Resume' : 'Pause';
	return {
		av: $elm$core$String$toUpper(verb) + (' · ' + $elm$core$String$toUpper(r.ar)),
		hg: verb + ' patrol',
		km: verb,
		eb: 'Pause or resume [' + (r.ar + ']')
	};
};
var $author$project$StatusLines$TogglePause = {$: 1};
var $author$project$StatusLines$serviceText = function (r) {
	return $elm$core$String$fromInt(r.kl) + (' ships sunk · ' + ($elm$core$String$fromInt(r.k2) + (' submarines sunk · ' + ($elm$core$String$fromInt(r.k4) + (' two-submarine patrols' + (' · ' + ($elm$core$String$fromInt(r.jT) + (((r.jT === 1) ? ' civilian rescued' : ' civilians rescued') + ((r.jI > 0) ? (' · ' + ($elm$core$String$fromInt(r.jI) + ' aircraft downed')) : '')))))))));
};
var $author$project$StatusLines$resourcesText = F2(
	function (engine, r) {
		return 'FUEL ' + ($elm$core$String$fromInt(
			$elm$core$Basics$round(r.gR)) + ('/' + ($elm$core$String$fromInt(
			$elm$core$Basics$floor(r.ii)) + ('% · BATTERY ' + ($elm$core$String$fromInt(
			$elm$core$Basics$round(r.ev)) + ('/' + ($elm$core$String$fromInt(
			$elm$core$Basics$floor(r.i9)) + ('% · OXYGEN ' + ($elm$core$String$fromInt(
			$elm$core$Basics$round(r.hB)) + ('% · ' + (engine + (' · ' + (A2($author$project$Sim$Text$toFixed, 1, r.g9) + ' kn available')))))))))))));
	});
var $author$project$StatusLines$stationMessage = function (r) {
	var message = function () {
		var _v0 = $author$project$UiStation$fromKey(r.kb);
		_v0$3:
		while (true) {
			if (!_v0.$) {
				switch (_v0.a) {
					case 0:
						return r.bQ.cx;
					case 4:
						return r.bQ.hp;
					case 5:
						return r.bQ.cf;
					default:
						break _v0$3;
				}
			} else {
				break _v0$3;
			}
		}
		return r.bQ.ke;
	}();
	return {
		ax: r.ax,
		aB: message.aB,
		aM: message.il ? ('Press ' + (r.hS + ' to raise it.')) : '',
		aQ: message.aQ,
		aY: message.aY
	};
};
var $author$project$StatusLines$view = function (_v0) {
	var service = _v0.c$;
	var reading = _v0.O;
	var group = _v0.d1;
	if (group.$ === 1) {
		var name = group.a;
		return A2(
			$elm$html$Html$div,
			_List_fromArray(
				[
					$elm$html$Html$Attributes$class('status-lines-error')
				]),
			_List_fromArray(
				[
					$elm$html$Html$text('No status line is named ' + name)
				]));
	} else {
		switch (group.a) {
			case 0:
				var pause = $author$project$StatusLines$pauseText(reading.d3);
				return A2(
					$elm$html$Html$button,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('pause'),
							$elm$html$Html$Attributes$class('pause-button'),
							$elm$html$Html$Attributes$title(pause.eb),
							A2($elm$html$Html$Attributes$attribute, 'aria-label', pause.hg),
							A2($elm$html$Html$Attributes$attribute, 'data-short', pause.km),
							$elm$html$Html$Events$onClick($author$project$StatusLines$TogglePause)
						]),
					_List_fromArray(
						[
							$elm$html$Html$text(pause.av)
						]));
			case 1:
				return A2(
					$elm$html$Html$span,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('engine-status')
						]),
					_List_fromArray(
						[
							$elm$html$Html$text(reading.cE)
						]));
			case 2:
				return A2(
					$elm$html$Html$div,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('helm-status'),
							$elm$html$Html$Attributes$class('helm-status')
						]),
					_List_fromArray(
						[
							$elm$html$Html$text(
							A2(
								$elm$core$Maybe$withDefault,
								'',
								A2($elm$core$Maybe$map, $author$project$StatusLines$helmText, reading.j7)))
						]));
			case 3:
				return A2(
					$elm$html$Html$div,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('mobile-boat-resources'),
							$elm$html$Html$Attributes$class('mobile-boat-resources')
						]),
					_List_fromArray(
						[
							$elm$html$Html$text(
							A2(
								$elm$core$Maybe$withDefault,
								'',
								A2(
									$elm$core$Maybe$map,
									$author$project$StatusLines$resourcesText(reading.cE),
									reading.fg)))
						]));
			case 4:
				return A2(
					$elm$html$Html$p,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('service-record')
						]),
					_List_fromArray(
						[
							$elm$html$Html$text(
							A2(
								$elm$core$Maybe$withDefault,
								'',
								A2($elm$core$Maybe$map, $author$project$StatusLines$serviceText, service)))
						]));
			case 5:
				return A2(
					$elm$html$Html$span,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('replay-event')
						]),
					_List_fromArray(
						[
							$elm$html$Html$text(reading.eq)
						]));
			default:
				var message = A2(
					$elm$core$Maybe$withDefault,
					{ax: false, aB: '', aM: '', aQ: '', aY: ''},
					A2($elm$core$Maybe$map, $author$project$StatusLines$stationMessage, reading.eA));
				return A2(
					$elm$html$Html$div,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('view-message'),
							$elm$html$Html$Attributes$class('view-message'),
							$elm$html$Html$Attributes$classList(
							_List_fromArray(
								[
									_Utils_Tuple2('hidden', !message.ax)
								]))
						]),
					_List_fromArray(
						[
							$elm$html$Html$text(message.aQ),
							A2($elm$html$Html$br, _List_Nil, _List_Nil),
							A2(
							$elm$html$Html$small,
							_List_Nil,
							A2(
								$elm$core$List$cons,
								$elm$html$Html$text(message.aB),
								$author$project$StatusLines$hints(message)))
						]));
		}
	}
};
var $elm$json$Json$Decode$decodeString = _Json_runOnString;
var $author$project$ServiceRecords$add = F2(
	function (raw, current) {
		var _v0 = A2($elm$json$Json$Decode$decodeString, $author$project$ServiceRecords$decoder, raw);
		if (!_v0.$) {
			var patrol = _v0.a;
			return {
				kl: current.kl + patrol.kl,
				k2: current.k2 + patrol.k2,
				k4: (patrol.k2 >= 2) ? (current.k4 + 1) : current.k4,
				jI: current.jI + patrol.jI,
				jT: current.jT + patrol.jT
			};
		} else {
			return current;
		}
	});
var $author$project$ServiceRecords$Totals = F5(
	function (ships, submarines, doubleHunts, civiliansRescued, aircraftDowned) {
		return {kl: ships, k2: submarines, k4: doubleHunts, jI: aircraftDowned, jT: civiliansRescued};
	});
var $author$project$ServiceRecords$totals = A2(
	$elm$core$List$foldl,
	$author$project$ServiceRecords$add,
	A5($author$project$ServiceRecords$Totals, 0, 0, 0, 0, 0));
var $author$project$StatusLines$statusPause = _Platform_outgoingPort(
	'statusPause',
	function ($) {
		return $elm$json$Json$Encode$null;
	});
var $author$project$StatusLines$update = F2(
	function (msg, model) {
		switch (msg.$) {
			case 0:
				var r = msg.a;
				return _Utils_Tuple2(
					_Utils_update(
						model,
						{O: r}),
					$elm$core$Platform$Cmd$none);
			case 1:
				return _Utils_Tuple2(
					model,
					$author$project$StatusLines$statusPause(0));
			default:
				var entries = msg.a;
				return _Utils_Tuple2(
					_Utils_update(
						model,
						{
							c$: $elm$core$Maybe$Just(
								$author$project$ServiceRecords$totals(entries))
						}),
					$elm$core$Platform$Cmd$none);
		}
	});
var $author$project$StatusLines$Helm = 2;
var $author$project$StatusLines$Engine = 1;
var $author$project$StatusLines$Replay = 5;
var $author$project$StatusLines$Service = 4;
var $author$project$StatusLines$Resources = 3;
var $author$project$StatusLines$PauseGroup = 0;
var $author$project$StatusLines$MessageGroup = 6;
var $author$project$StatusLines$groupNamed = function (name) {
	switch (name) {
		case 'pause':
			return $elm$core$Result$Ok(0);
		case 'engine':
			return $elm$core$Result$Ok(1);
		case 'helm':
			return $elm$core$Result$Ok(2);
		case 'resources':
			return $elm$core$Result$Ok(3);
		case 'service':
			return $elm$core$Result$Ok(4);
		case 'replay':
			return $elm$core$Result$Ok(5);
		case 'message':
			return $elm$core$Result$Ok(6);
		default:
			return $elm$core$Result$Err(name);
	}
};
var $author$project$StatusLines$statusReading = _Platform_incomingPort(
	'statusReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (resources) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (message) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (replay) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (engine) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (pause) {
											return A2(
												$elm$json$Json$Decode$andThen,
												function (helm) {
													return $elm$json$Json$Decode$succeed(
														{j7: helm, d3: pause, cE: engine, eq: replay, eA: message, fg: resources});
												},
												A2(
													$elm$json$Json$Decode$field,
													'helm',
													$elm$json$Json$Decode$oneOf(
														_List_fromArray(
															[
																$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
																A2(
																$elm$json$Json$Decode$map,
																$elm$core$Maybe$Just,
																A2(
																	$elm$json$Json$Decode$andThen,
																	function (targetHeading) {
																		return A2(
																			$elm$json$Json$Decode$andThen,
																			function (targetSpeed) {
																				return A2(
																					$elm$json$Json$Decode$andThen,
																					function (targetDepth) {
																						return A2(
																							$elm$json$Json$Decode$andThen,
																							function (heading) {
																								return A2(
																									$elm$json$Json$Decode$andThen,
																									function (speed) {
																										return A2(
																											$elm$json$Json$Decode$andThen,
																											function (depth) {
																												return $elm$json$Json$Decode$succeed(
																													{kd: depth, ko: speed, kI: heading, k8: targetDepth, k9: targetSpeed, lg: targetHeading});
																											},
																											A2($elm$json$Json$Decode$field, 'depth', $elm$json$Json$Decode$float));
																									},
																									A2($elm$json$Json$Decode$field, 'speed', $elm$json$Json$Decode$float));
																							},
																							A2($elm$json$Json$Decode$field, 'heading', $elm$json$Json$Decode$float));
																					},
																					A2($elm$json$Json$Decode$field, 'targetDepth', $elm$json$Json$Decode$float));
																			},
																			A2($elm$json$Json$Decode$field, 'targetSpeed', $elm$json$Json$Decode$float));
																	},
																	A2($elm$json$Json$Decode$field, 'targetHeading', $elm$json$Json$Decode$float)))
															]))));
										},
										A2(
											$elm$json$Json$Decode$field,
											'pause',
											A2(
												$elm$json$Json$Decode$andThen,
												function (paused) {
													return A2(
														$elm$json$Json$Decode$andThen,
														function (key) {
															return $elm$json$Json$Decode$succeed(
																{ar: key, aF: paused});
														},
														A2($elm$json$Json$Decode$field, 'key', $elm$json$Json$Decode$string));
												},
												A2($elm$json$Json$Decode$field, 'paused', $elm$json$Json$Decode$bool))));
								},
								A2($elm$json$Json$Decode$field, 'engine', $elm$json$Json$Decode$string));
						},
						A2($elm$json$Json$Decode$field, 'replay', $elm$json$Json$Decode$string));
				},
				A2(
					$elm$json$Json$Decode$field,
					'message',
					$elm$json$Json$Decode$oneOf(
						_List_fromArray(
							[
								$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
								A2(
								$elm$json$Json$Decode$map,
								$elm$core$Maybe$Just,
								A2(
									$elm$json$Json$Decode$andThen,
									function (messages) {
										return A2(
											$elm$json$Json$Decode$andThen,
											function (mastKey) {
												return A2(
													$elm$json$Json$Decode$andThen,
													function (shown) {
														return A2(
															$elm$json$Json$Decode$andThen,
															function (view) {
																return $elm$json$Json$Decode$succeed(
																	{kb: view, ax: shown, hS: mastKey, bQ: messages});
															},
															A2($elm$json$Json$Decode$field, 'view', $elm$json$Json$Decode$string));
													},
													A2($elm$json$Json$Decode$field, 'shown', $elm$json$Json$Decode$bool));
											},
											A2($elm$json$Json$Decode$field, 'mastKey', $elm$json$Json$Decode$string));
									},
									A2(
										$elm$json$Json$Decode$field,
										'messages',
										A2(
											$elm$json$Json$Decode$andThen,
											function (tower) {
												return A2(
													$elm$json$Json$Decode$andThen,
													function (scope) {
														return A2(
															$elm$json$Json$Decode$andThen,
															function (drone) {
																return A2(
																	$elm$json$Json$Decode$andThen,
																	function (gun) {
																		return $elm$json$Json$Decode$succeed(
																			{cf: gun, ke: drone, cx: scope, hp: tower});
																	},
																	A2(
																		$elm$json$Json$Decode$field,
																		'gun',
																		A2(
																			$elm$json$Json$Decode$andThen,
																			function (touchHint) {
																				return A2(
																					$elm$json$Json$Decode$andThen,
																					function (mastHint) {
																						return A2(
																							$elm$json$Json$Decode$andThen,
																							function (headline) {
																								return A2(
																									$elm$json$Json$Decode$andThen,
																									function (detail) {
																										return $elm$json$Json$Decode$succeed(
																											{aB: detail, aQ: headline, il: mastHint, aY: touchHint});
																									},
																									A2($elm$json$Json$Decode$field, 'detail', $elm$json$Json$Decode$string));
																							},
																							A2($elm$json$Json$Decode$field, 'headline', $elm$json$Json$Decode$string));
																					},
																					A2($elm$json$Json$Decode$field, 'mastHint', $elm$json$Json$Decode$bool));
																			},
																			A2($elm$json$Json$Decode$field, 'touchHint', $elm$json$Json$Decode$string))));
															},
															A2(
																$elm$json$Json$Decode$field,
																'drone',
																A2(
																	$elm$json$Json$Decode$andThen,
																	function (touchHint) {
																		return A2(
																			$elm$json$Json$Decode$andThen,
																			function (mastHint) {
																				return A2(
																					$elm$json$Json$Decode$andThen,
																					function (headline) {
																						return A2(
																							$elm$json$Json$Decode$andThen,
																							function (detail) {
																								return $elm$json$Json$Decode$succeed(
																									{aB: detail, aQ: headline, il: mastHint, aY: touchHint});
																							},
																							A2($elm$json$Json$Decode$field, 'detail', $elm$json$Json$Decode$string));
																					},
																					A2($elm$json$Json$Decode$field, 'headline', $elm$json$Json$Decode$string));
																			},
																			A2($elm$json$Json$Decode$field, 'mastHint', $elm$json$Json$Decode$bool));
																	},
																	A2($elm$json$Json$Decode$field, 'touchHint', $elm$json$Json$Decode$string))));
													},
													A2(
														$elm$json$Json$Decode$field,
														'scope',
														A2(
															$elm$json$Json$Decode$andThen,
															function (touchHint) {
																return A2(
																	$elm$json$Json$Decode$andThen,
																	function (mastHint) {
																		return A2(
																			$elm$json$Json$Decode$andThen,
																			function (headline) {
																				return A2(
																					$elm$json$Json$Decode$andThen,
																					function (detail) {
																						return $elm$json$Json$Decode$succeed(
																							{aB: detail, aQ: headline, il: mastHint, aY: touchHint});
																					},
																					A2($elm$json$Json$Decode$field, 'detail', $elm$json$Json$Decode$string));
																			},
																			A2($elm$json$Json$Decode$field, 'headline', $elm$json$Json$Decode$string));
																	},
																	A2($elm$json$Json$Decode$field, 'mastHint', $elm$json$Json$Decode$bool));
															},
															A2($elm$json$Json$Decode$field, 'touchHint', $elm$json$Json$Decode$string))));
											},
											A2(
												$elm$json$Json$Decode$field,
												'tower',
												A2(
													$elm$json$Json$Decode$andThen,
													function (touchHint) {
														return A2(
															$elm$json$Json$Decode$andThen,
															function (mastHint) {
																return A2(
																	$elm$json$Json$Decode$andThen,
																	function (headline) {
																		return A2(
																			$elm$json$Json$Decode$andThen,
																			function (detail) {
																				return $elm$json$Json$Decode$succeed(
																					{aB: detail, aQ: headline, il: mastHint, aY: touchHint});
																			},
																			A2($elm$json$Json$Decode$field, 'detail', $elm$json$Json$Decode$string));
																	},
																	A2($elm$json$Json$Decode$field, 'headline', $elm$json$Json$Decode$string));
															},
															A2($elm$json$Json$Decode$field, 'mastHint', $elm$json$Json$Decode$bool));
													},
													A2($elm$json$Json$Decode$field, 'touchHint', $elm$json$Json$Decode$string)))))))
							]))));
		},
		A2(
			$elm$json$Json$Decode$field,
			'resources',
			$elm$json$Json$Decode$oneOf(
				_List_fromArray(
					[
						$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
						A2(
						$elm$json$Json$Decode$map,
						$elm$core$Maybe$Just,
						A2(
							$elm$json$Json$Decode$andThen,
							function (batteryBank) {
								return A2(
									$elm$json$Json$Decode$andThen,
									function (fuelTank) {
										return A2(
											$elm$json$Json$Decode$andThen,
											function (battery) {
												return A2(
													$elm$json$Json$Decode$andThen,
													function (oxygen) {
														return A2(
															$elm$json$Json$Decode$andThen,
															function (ahead) {
																return A2(
																	$elm$json$Json$Decode$andThen,
																	function (fuel) {
																		return $elm$json$Json$Decode$succeed(
																			{gR: fuel, g9: ahead, hB: oxygen, ev: battery, ii: fuelTank, i9: batteryBank});
																	},
																	A2($elm$json$Json$Decode$field, 'fuel', $elm$json$Json$Decode$float));
															},
															A2($elm$json$Json$Decode$field, 'ahead', $elm$json$Json$Decode$float));
													},
													A2($elm$json$Json$Decode$field, 'oxygen', $elm$json$Json$Decode$float));
											},
											A2($elm$json$Json$Decode$field, 'battery', $elm$json$Json$Decode$float));
									},
									A2($elm$json$Json$Decode$field, 'fuelTank', $elm$json$Json$Decode$float));
							},
							A2($elm$json$Json$Decode$field, 'batteryBank', $elm$json$Json$Decode$float)))
					])))));
var $author$project$StatusLines$serviceHistory = _Platform_incomingPort(
	'serviceHistory',
	$elm$json$Json$Decode$list($elm$json$Json$Decode$string));
var $author$project$StatusLines$ReadServiceHistory = function (a) {
	return {$: 2, a: a};
};
var $author$project$StatusLines$main = $elm$browser$Browser$element(
	{
		j8: function (name) {
			return _Utils_Tuple2(
				{
					d1: $author$project$StatusLines$groupNamed(name),
					O: {
						j7: $elm$core$Maybe$Nothing,
						d3: {ar: 'Esc', aF: false},
						cE: 'RUNNING ON BATTERIES',
						eq: '',
						eA: $elm$core$Maybe$Nothing,
						fg: $elm$core$Maybe$Nothing
					},
					c$: $elm$core$Maybe$Nothing
				},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$StatusLines$view,
		kC: $author$project$StatusLines$update,
		lf: function (_v0) {
			return $elm$core$Platform$Sub$batch(
				_List_fromArray(
					[
						$author$project$StatusLines$statusReading($author$project$StatusLines$Read),
						$author$project$StatusLines$serviceHistory($author$project$StatusLines$ReadServiceHistory)
					]));
		}
	});
var $author$project$SoundToggle$Read = function (a) {
	return {$: 0, a: a};
};
var $elm$virtual_dom$VirtualDom$nodeNS = function (tag) {
	return _VirtualDom_nodeNS(
		_VirtualDom_noScript(tag));
};
var $author$project$SoundToggle$svgNode = $elm$virtual_dom$VirtualDom$nodeNS('http://www.w3.org/2000/svg');
var $author$project$SoundToggle$path = function (d) {
	return A3(
		$author$project$SoundToggle$svgNode,
		'path',
		_List_fromArray(
			[
				A2($elm$html$Html$Attributes$attribute, 'd', d)
			]),
		_List_Nil);
};
var $author$project$SoundToggle$icon = function (on) {
	return A3(
		$author$project$SoundToggle$svgNode,
		'svg',
		_List_fromArray(
			[
				A2($elm$html$Html$Attributes$attribute, 'viewBox', '0 0 24 24'),
				A2($elm$html$Html$Attributes$attribute, 'fill', 'none'),
				A2($elm$html$Html$Attributes$attribute, 'stroke', 'currentColor'),
				A2($elm$html$Html$Attributes$attribute, 'stroke-width', '1.8'),
				A2($elm$html$Html$Attributes$attribute, 'aria-hidden', 'true')
			]),
		_List_fromArray(
			[
				$author$project$SoundToggle$path('M11 4 5 9H2v6h3l6 5Z'),
				on ? $author$project$SoundToggle$path('M15 8a6 6 0 0 1 0 8m3-12a11 11 0 0 1 0 16') : $author$project$SoundToggle$path('m16 9 6 6m0-6-6 6')
			]));
};
var $author$project$SoundToggle$Toggle = {$: 1};
var $author$project$SoundToggle$view = function (r) {
	return A2(
		$elm$html$Html$button,
		_Utils_ap(
			_List_fromArray(
				[
					$elm$html$Html$Attributes$id('sound'),
					$elm$html$Html$Attributes$title('Toggle procedural audio'),
					A2(
					$elm$html$Html$Attributes$attribute,
					'aria-label',
					r.A ? 'Disable sound' : 'Enable sound'),
					A2(
					$elm$html$Html$Attributes$attribute,
					'aria-pressed',
					r.A ? 'true' : 'false'),
					$elm$html$Html$Events$onClick($author$project$SoundToggle$Toggle)
				]),
			A2(
				$elm$core$List$map,
				function (a) {
					return A2($elm$html$Html$Attributes$attribute, 'data-' + a.cn, a.aA);
				},
				r.cq)),
		_List_fromArray(
			[
				$author$project$SoundToggle$icon(r.A),
				A2(
				$elm$html$Html$span,
				_List_Nil,
				_List_fromArray(
					[
						$elm$html$Html$text(
						r.A ? 'ON' : 'OFF')
					]))
			]));
};
var $author$project$SoundToggle$Audio = F2(
	function (name, value) {
		return {cn: name, aA: value};
	});
var $author$project$SoundToggle$receiptAttributes = function (last) {
	return _Utils_ap(
		A2(
			$elm$core$Maybe$withDefault,
			_List_Nil,
			A2(
				$elm$core$Maybe$map,
				function (kind) {
					return _List_fromArray(
						[
							A2($author$project$SoundToggle$Audio, 'last-acoustic', kind)
						]);
				},
				last.dL)),
		_List_fromArray(
			[
				A2(
				$author$project$SoundToggle$Audio,
				'last-delay',
				A2($author$project$Sim$Text$toFixed, 3, last.dZ)),
				A2(
				$author$project$SoundToggle$Audio,
				'last-gain',
				A2(
					$author$project$Sim$Text$toFixed,
					4,
					A2($elm$core$Maybe$withDefault, last.gS, last.jb))),
				A2(
				$author$project$SoundToggle$Audio,
				'last-cutoff',
				A2(
					$author$project$Sim$Text$toFixed,
					0,
					A2($elm$core$Maybe$withDefault, last.hu, last.jw)))
			]));
};
var $author$project$SoundToggle$describe = function (r) {
	return {
		A: r.A,
		cq: function () {
			var _v0 = r.et;
			if (_v0.$ === 1) {
				return _List_Nil;
			} else {
				var status = _v0.a;
				return _Utils_ap(
					_List_fromArray(
						[
							A2($author$project$SoundToggle$Audio, 'audio-context', status.hK),
							A2(
							$author$project$SoundToggle$Audio,
							'engine-sources',
							$elm$core$String$fromInt(status.hM)),
							A2(
							$author$project$SoundToggle$Audio,
							'effects',
							$elm$core$String$fromInt(status.hL))
						]),
					A2(
						$elm$core$Maybe$withDefault,
						_List_Nil,
						A2($elm$core$Maybe$map, $author$project$SoundToggle$receiptAttributes, status.gY)));
			}
		}()
	};
};
var $author$project$SoundToggle$soundOrder = _Platform_outgoingPort('soundOrder', $elm$json$Json$Encode$string);
var $author$project$SoundToggle$update = F2(
	function (msg, model) {
		if (!msg.$) {
			var r = msg.a;
			return _Utils_Tuple2(
				$author$project$SoundToggle$describe(r),
				$elm$core$Platform$Cmd$none);
		} else {
			return _Utils_Tuple2(
				model,
				$author$project$SoundToggle$soundOrder('toggle'));
		}
	});
var $author$project$SoundToggle$soundReading = _Platform_incomingPort(
	'soundReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (status) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (on) {
					return $elm$json$Json$Decode$succeed(
						{A: on, et: status});
				},
				A2($elm$json$Json$Decode$field, 'on', $elm$json$Json$Decode$bool));
		},
		A2(
			$elm$json$Json$Decode$field,
			'status',
			$elm$json$Json$Decode$oneOf(
				_List_fromArray(
					[
						$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
						A2(
						$elm$json$Json$Decode$map,
						$elm$core$Maybe$Just,
						A2(
							$elm$json$Json$Decode$andThen,
							function (engines) {
								return A2(
									$elm$json$Json$Decode$andThen,
									function (effects) {
										return A2(
											$elm$json$Json$Decode$andThen,
											function (context) {
												return A2(
													$elm$json$Json$Decode$andThen,
													function (last) {
														return $elm$json$Json$Decode$succeed(
															{gY: last, hK: context, hL: effects, hM: engines});
													},
													A2(
														$elm$json$Json$Decode$field,
														'last',
														$elm$json$Json$Decode$oneOf(
															_List_fromArray(
																[
																	$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
																	A2(
																	$elm$json$Json$Decode$map,
																	$elm$core$Maybe$Just,
																	A2(
																		$elm$json$Json$Decode$andThen,
																		function (currentCutoff) {
																			return A2(
																				$elm$json$Json$Decode$andThen,
																				function (currentGain) {
																					return A2(
																						$elm$json$Json$Decode$andThen,
																						function (cutoff) {
																							return A2(
																								$elm$json$Json$Decode$andThen,
																								function (delay) {
																									return A2(
																										$elm$json$Json$Decode$andThen,
																										function (kind) {
																											return A2(
																												$elm$json$Json$Decode$andThen,
																												function (gain) {
																													return $elm$json$Json$Decode$succeed(
																														{gS: gain, dL: kind, dZ: delay, hu: cutoff, jb: currentGain, jw: currentCutoff});
																												},
																												A2($elm$json$Json$Decode$field, 'gain', $elm$json$Json$Decode$float));
																										},
																										A2(
																											$elm$json$Json$Decode$field,
																											'kind',
																											$elm$json$Json$Decode$oneOf(
																												_List_fromArray(
																													[
																														$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
																														A2($elm$json$Json$Decode$map, $elm$core$Maybe$Just, $elm$json$Json$Decode$string)
																													]))));
																								},
																								A2($elm$json$Json$Decode$field, 'delay', $elm$json$Json$Decode$float));
																						},
																						A2($elm$json$Json$Decode$field, 'cutoff', $elm$json$Json$Decode$float));
																				},
																				A2(
																					$elm$json$Json$Decode$field,
																					'currentGain',
																					$elm$json$Json$Decode$oneOf(
																						_List_fromArray(
																							[
																								$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
																								A2($elm$json$Json$Decode$map, $elm$core$Maybe$Just, $elm$json$Json$Decode$float)
																							]))));
																		},
																		A2(
																			$elm$json$Json$Decode$field,
																			'currentCutoff',
																			$elm$json$Json$Decode$oneOf(
																				_List_fromArray(
																					[
																						$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
																						A2($elm$json$Json$Decode$map, $elm$core$Maybe$Just, $elm$json$Json$Decode$float)
																					])))))
																]))));
											},
											A2($elm$json$Json$Decode$field, 'context', $elm$json$Json$Decode$string));
									},
									A2($elm$json$Json$Decode$field, 'effects', $elm$json$Json$Decode$int));
							},
							A2($elm$json$Json$Decode$field, 'engines', $elm$json$Json$Decode$int)))
					])))));
var $author$project$SoundToggle$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2(
				{A: false, cq: _List_Nil},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$SoundToggle$view,
		kC: $author$project$SoundToggle$update,
		lf: function (_v1) {
			return $author$project$SoundToggle$soundReading($author$project$SoundToggle$Read);
		}
	});
var $author$project$PhotoDialog$Read = function (a) {
	return {$: 0, a: a};
};
var $author$project$PhotoDialog$Close = {$: 1};
var $author$project$PhotoDialog$view = function (r) {
	return A2(
		$elm$html$Html$div,
		_List_fromArray(
			[
				A2($elm$html$Html$Attributes$style, 'display', 'contents')
			]),
		_List_fromArray(
			[
				A2(
				$elm$html$Html$button,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('close-photo'),
						$elm$html$Html$Attributes$class('dialog-close'),
						A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Close photograph'),
						$elm$html$Html$Events$onClick($author$project$PhotoDialog$Close)
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('×')
					])),
				A2(
				$elm$html$Html$img,
				A2(
					$elm$core$List$cons,
					$elm$html$Html$Attributes$id('photo-full'),
					A2(
						$elm$core$List$cons,
						$elm$html$Html$Attributes$alt('Captured patrol photograph'),
						(r.Y === '') ? _List_Nil : _List_fromArray(
							[
								$elm$html$Html$Attributes$src(r.Y)
							]))),
				_List_Nil),
				A2(
				$elm$html$Html$h2,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('photo-title')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text(r.eb)
					])),
				A2(
				$elm$html$Html$p,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('photo-meta')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text(r.cS)
					]))
			]));
};
var $author$project$PhotoDialog$photoClose = _Platform_outgoingPort(
	'photoClose',
	function ($) {
		return $elm$json$Json$Encode$null;
	});
var $author$project$PhotoDialog$update = F2(
	function (msg, model) {
		if (!msg.$) {
			var r = msg.a;
			return _Utils_Tuple2(
				{
					Y: r.Y,
					eb: r.eb,
					cS: $author$project$PhotoDetails$text(r.gZ)
				},
				$elm$core$Platform$Cmd$none);
		} else {
			return _Utils_Tuple2(
				model,
				$author$project$PhotoDialog$photoClose(0));
		}
	});
var $author$project$PhotoDialog$photoReading = _Platform_incomingPort(
	'photoReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (title) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (image) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (meta) {
							return $elm$json$Json$Decode$succeed(
								{gZ: meta, Y: image, eb: title});
						},
						A2(
							$elm$json$Json$Decode$field,
							'meta',
							A2(
								$elm$json$Json$Decode$andThen,
								function (receivedAt) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (coverage) {
											return A2(
												$elm$json$Json$Decode$andThen,
												function (takenAt) {
													return A2(
														$elm$json$Json$Decode$andThen,
														function (bearing) {
															return A2(
																$elm$json$Json$Decode$andThen,
																function (source) {
																	return A2(
																		$elm$json$Json$Decode$andThen,
																		function (night) {
																			return A2(
																				$elm$json$Json$Decode$andThen,
																				function (depth) {
																					return $elm$json$Json$Decode$succeed(
																						{kd: depth, kg: night, kA: source, kE: bearing, kK: takenAt, kN: coverage, k1: receivedAt});
																				},
																				A2($elm$json$Json$Decode$field, 'depth', $elm$json$Json$Decode$float));
																		},
																		A2($elm$json$Json$Decode$field, 'night', $elm$json$Json$Decode$bool));
																},
																A2($elm$json$Json$Decode$field, 'source', $elm$json$Json$Decode$string));
														},
														A2($elm$json$Json$Decode$field, 'bearing', $elm$json$Json$Decode$float));
												},
												A2($elm$json$Json$Decode$field, 'takenAt', $elm$json$Json$Decode$float));
										},
										A2(
											$elm$json$Json$Decode$field,
											'coverage',
											$elm$json$Json$Decode$oneOf(
												_List_fromArray(
													[
														$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
														A2($elm$json$Json$Decode$map, $elm$core$Maybe$Just, $elm$json$Json$Decode$float)
													]))));
								},
								A2(
									$elm$json$Json$Decode$field,
									'receivedAt',
									$elm$json$Json$Decode$oneOf(
										_List_fromArray(
											[
												$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
												A2($elm$json$Json$Decode$map, $elm$core$Maybe$Just, $elm$json$Json$Decode$float)
											]))))));
				},
				A2($elm$json$Json$Decode$field, 'image', $elm$json$Json$Decode$string));
		},
		A2($elm$json$Json$Decode$field, 'title', $elm$json$Json$Decode$string)));
var $author$project$PhotoDialog$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2(
				{Y: '', eb: '', cS: ''},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$PhotoDialog$view,
		kC: $author$project$PhotoDialog$update,
		lf: function (_v1) {
			return $author$project$PhotoDialog$photoReading($author$project$PhotoDialog$Read);
		}
	});
var $author$project$HelmCompass$rotate = function (degrees) {
	return A2(
		$elm$html$Html$Attributes$style,
		'transform',
		'rotate(' + ($elm$core$String$fromFloat(degrees) + 'deg)'));
};
var $author$project$HelmCompass$tick = function (degrees) {
	return A2(
		$elm$html$Html$i,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$class(
				(!A2($elm$core$Basics$modBy, 30, degrees)) ? 'compass-tick major' : 'compass-tick'),
				$author$project$HelmCompass$rotate(degrees)
			]),
		_List_Nil);
};
var $author$project$HelmCompass$cardLabel = function (degrees) {
	switch (degrees) {
		case 0:
			return 'N';
		case 90:
			return 'E';
		case 180:
			return 'S';
		case 270:
			return 'W';
		default:
			return $elm$core$String$fromInt((degrees / 10) | 0);
	}
};
var $author$project$HelmCompass$label = function (degrees) {
	return A2(
		$elm$html$Html$span,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$class('compass-label'),
				$author$project$HelmCompass$rotate(degrees)
			]),
		_List_fromArray(
			[
				A2(
				$elm$html$Html$b,
				_List_Nil,
				_List_fromArray(
					[
						$elm$html$Html$text(
						$author$project$HelmCompass$cardLabel(degrees))
					]))
			]));
};
var $author$project$HelmCompass$threeDigits = function (degrees) {
	return A3(
		$elm$core$String$padLeft,
		3,
		'0',
		$elm$core$String$fromInt(
			A2(
				$elm$core$Basics$modBy,
				360,
				$elm$core$Basics$round(degrees))));
};
var $author$project$HelmCompass$view = function (reading) {
	return A2(
		$elm$html$Html$div,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$class('helm-compass')
			]),
		_List_fromArray(
			[
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('compass-card'),
						$author$project$HelmCompass$rotate(-reading.kI)
					]),
				_Utils_ap(
					A2(
						$elm$core$List$map,
						$author$project$HelmCompass$tick,
						A2(
							$elm$core$List$map,
							$elm$core$Basics$mul(10),
							A2($elm$core$List$range, 0, 35))),
					_Utils_ap(
						A2(
							$elm$core$List$map,
							$author$project$HelmCompass$label,
							A2(
								$elm$core$List$map,
								$elm$core$Basics$mul(30),
								A2($elm$core$List$range, 0, 11))),
						_List_fromArray(
							[
								A2(
								$elm$html$Html$div,
								_List_fromArray(
									[
										$elm$html$Html$Attributes$class('compass-needle')
									]),
								_List_fromArray(
									[
										A2(
										$elm$html$Html$i,
										_List_fromArray(
											[
												$elm$html$Html$Attributes$class('needle-north')
											]),
										_List_Nil),
										A2(
										$elm$html$Html$i,
										_List_fromArray(
											[
												$elm$html$Html$Attributes$class('needle-south')
											]),
										_List_Nil)
									]))
							])))),
				A2(
				$elm$html$Html$i,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('compass-request'),
						$author$project$HelmCompass$rotate(reading.dj - reading.kI)
					]),
				_List_Nil),
				A2(
				$elm$html$Html$i,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('compass-lubber')
					]),
				_List_Nil),
				A2(
				$elm$html$Html$b,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('compass-readout')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text(
						$author$project$HelmCompass$threeDigits(reading.kI) + '°')
					]))
			]));
};
var $author$project$HelmCompass$compassReading = _Platform_incomingPort(
	'compassReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (requested) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (heading) {
					return $elm$json$Json$Decode$succeed(
						{kI: heading, dj: requested});
				},
				A2($elm$json$Json$Decode$field, 'heading', $elm$json$Json$Decode$float));
		},
		A2($elm$json$Json$Decode$field, 'requested', $elm$json$Json$Decode$float)));
var $author$project$HelmCompass$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2(
				{kI: 0, dj: 0},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$HelmCompass$view,
		kC: F2(
			function (reading, _v1) {
				return _Utils_Tuple2(reading, $elm$core$Platform$Cmd$none);
			}),
		lf: function (_v2) {
			return $author$project$HelmCompass$compassReading($elm$core$Basics$identity);
		}
	});
var $author$project$HelmCaption$Submarine = 0;
var $author$project$HelmCaption$DroneRemote = 1;
var $author$project$HelmCaption$DroneOffline = 3;
var $author$project$HelmCaption$DroneReturning = 2;
var $author$project$HelmCaption$helm = function (r) {
	return (!r.ke) ? 0 : ((r.u === 'remote') ? 1 : ((r.u === 'return') ? 2 : 3));
};
var $author$project$HelmCaption$helmText = function (h) {
	switch (h) {
		case 0:
			return 'SUBMARINE HELM';
		case 1:
			return 'DRONE HELM';
		case 2:
			return 'DRONE · AUTO RETURN';
		default:
			return 'DRONE · OFFLINE';
	}
};
var $author$project$HelmCaption$view = function (r) {
	return A2(
		$elm$html$Html$div,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$class('helm-caption')
			]),
		_List_fromArray(
			[
				A2(
				$elm$html$Html$b,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('helm-mode')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text(
						$author$project$HelmCaption$helmText(
							$author$project$HelmCaption$helm(r)))
					])),
				A2(
				$elm$html$Html$span,
				_List_Nil,
				_List_fromArray(
					[
						A2(
						$elm$html$Html$i,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$class('actual-key')
							]),
						_List_Nil),
						$elm$html$Html$text(' ACTUAL '),
						A2(
						$elm$html$Html$i,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$class('request-key')
							]),
						_List_Nil),
						$elm$html$Html$text(' REQUESTED')
					]))
			]));
};
var $author$project$HelmCaption$helmCaptionReading = _Platform_incomingPort(
	'helmCaptionReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (drone) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (mode) {
					return $elm$json$Json$Decode$succeed(
						{u: mode, ke: drone});
				},
				A2($elm$json$Json$Decode$field, 'mode', $elm$json$Json$Decode$string));
		},
		A2($elm$json$Json$Decode$field, 'drone', $elm$json$Json$Decode$bool)));
var $author$project$HelmCaption$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2(
				{u: '', ke: false},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$HelmCaption$view,
		kC: F2(
			function (reading, _v1) {
				return _Utils_Tuple2(reading, $elm$core$Platform$Cmd$none);
			}),
		lf: function (_v2) {
			return $author$project$HelmCaption$helmCaptionReading($elm$core$Basics$identity);
		}
	});
var $author$project$CaptainsLog$row = function (entry) {
	return _Utils_Tuple2(
		entry.ar,
		A2(
			$elm$html$Html$div,
			_List_fromArray(
				[
					$elm$html$Html$Attributes$class('log-entry ' + entry.dL)
				]),
			_List_fromArray(
				[
					A3(
					$elm$html$Html$node,
					'time',
					_List_Nil,
					_List_fromArray(
						[
							$elm$html$Html$text(entry.bi)
						])),
					A2(
					$elm$html$Html$span,
					_List_Nil,
					_List_fromArray(
						[
							$elm$html$Html$text(entry.av)
						]))
				])));
};
var $author$project$CaptainsLog$view = function (reading) {
	return A2(
		$elm$html$Html$section,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$class('log-panel')
			]),
		_List_fromArray(
			[
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('section-heading')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('CAPTAIN’S LOG '),
						A2(
						$elm$html$Html$span,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('log-count')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text(reading.cr)
							]))
					])),
				A3(
				$elm$html$Html$Keyed$node,
				'div',
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('log'),
						A2($elm$html$Html$Attributes$attribute, 'role', 'log'),
						A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Captain’s log entries'),
						$elm$html$Html$Attributes$tabindex(0)
					]),
				A2($elm$core$List$map, $author$project$CaptainsLog$row, reading.cV))
			]));
};
var $author$project$UiText$elapsed = function (seconds) {
	return A2(
		$author$project$UiText$pad,
		2,
		$elm$core$Basics$floor(seconds / 60)) + (':' + A2(
		$author$project$UiText$pad,
		2,
		$elm$core$Basics$floor(
			A2($author$project$Sim$Math$remainder, seconds, 60))));
};
var $author$project$CaptainsLog$describe = function (entries) {
	return {
		cr: A3(
			$elm$core$String$padLeft,
			2,
			'0',
			$elm$core$String$fromInt(
				$elm$core$List$length(entries))),
		cV: A2(
			$elm$core$List$map,
			function (entry) {
				return {
					ar: entry.ar,
					dL: entry.dL,
					av: entry.av,
					bi: $author$project$UiText$elapsed(entry.h3)
				};
			},
			entries)
	};
};
var $author$project$CaptainsLog$logReading = _Platform_incomingPort(
	'logReading',
	$elm$json$Json$Decode$list(
		A2(
			$elm$json$Json$Decode$andThen,
			function (seconds) {
				return A2(
					$elm$json$Json$Decode$andThen,
					function (text) {
						return A2(
							$elm$json$Json$Decode$andThen,
							function (kind) {
								return A2(
									$elm$json$Json$Decode$andThen,
									function (key) {
										return $elm$json$Json$Decode$succeed(
											{ar: key, dL: kind, av: text, h3: seconds});
									},
									A2($elm$json$Json$Decode$field, 'key', $elm$json$Json$Decode$string));
							},
							A2($elm$json$Json$Decode$field, 'kind', $elm$json$Json$Decode$string));
					},
					A2($elm$json$Json$Decode$field, 'text', $elm$json$Json$Decode$string));
			},
			A2($elm$json$Json$Decode$field, 'seconds', $elm$json$Json$Decode$float))));
var $author$project$CaptainsLog$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2(
				{cr: '01', cV: _List_Nil},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$CaptainsLog$view,
		kC: F2(
			function (reading, _v1) {
				return _Utils_Tuple2(
					$author$project$CaptainsLog$describe(reading),
					$elm$core$Platform$Cmd$none);
			}),
		lf: function (_v2) {
			return $author$project$CaptainsLog$logReading($elm$core$Basics$identity);
		}
	});
var $author$project$WatchStrip$view = function (r) {
	return A2(
		$elm$html$Html$div,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$class('watch-strip')
			]),
		_Utils_ap(
			_List_fromArray(
				[
					A2(
					$elm$html$Html$span,
					_List_Nil,
					_List_fromArray(
						[
							A3(
							$elm$html$Html$node,
							'time',
							_List_fromArray(
								[
									$elm$html$Html$Attributes$id('watch-time'),
									A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Ship date and time in UTC')
								]),
							_List_fromArray(
								[
									$elm$html$Html$text(r.bi)
								]))
						])),
					A2(
					$elm$html$Html$span,
					_List_Nil,
					_List_fromArray(
						[
							$elm$html$Html$text('Patrol '),
							A3(
							$elm$html$Html$node,
							'time',
							_List_fromArray(
								[
									$elm$html$Html$Attributes$id('watch-elapsed')
								]),
							_List_fromArray(
								[
									$elm$html$Html$text(r.cT)
								]))
						])),
					A2(
					$elm$html$Html$span,
					_List_Nil,
					_List_fromArray(
						[
							$elm$html$Html$text('Depth limit '),
							A2(
							$elm$html$Html$b,
							_List_fromArray(
								[
									$elm$html$Html$Attributes$id('watch-limit')
								]),
							_List_fromArray(
								[
									$elm$html$Html$text(r.cs)
								]))
						]))
				]),
			A2(
				$elm$core$Maybe$withDefault,
				_List_Nil,
				A2(
					$elm$core$Maybe$map,
					function (relief) {
						return _List_fromArray(
							[
								A2(
								$elm$html$Html$b,
								_List_fromArray(
									[
										$elm$html$Html$Attributes$id('honeypot-countdown')
									]),
								_List_fromArray(
									[
										$elm$html$Html$text(relief)
									]))
							]);
					},
					r.cM))));
};
var $author$project$WatchStrip$describe = function (r) {
	return {
		bi: r.gQ + (' ' + ($author$project$UiText$clock(r.gW) + 'Z')),
		cs: $elm$core$String$fromFloat(r.i0) + ' m',
		cM: A2(
			$elm$core$Maybe$map,
			function (seconds) {
				return (seconds <= 0) ? 'Relief overhead' : ('Relief in ' + $author$project$UiText$elapsed(
					$elm$core$Basics$ceiling(seconds)));
			},
			r.jF),
		cT: $author$project$UiText$elapsed(r.jB)
	};
};
var $author$project$WatchStrip$watchReading = _Platform_incomingPort(
	'watchReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (reliefSeconds) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (patrolSeconds) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (depthLimit) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (hour) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (date) {
											return $elm$json$Json$Decode$succeed(
												{gQ: date, gW: hour, i0: depthLimit, jB: patrolSeconds, jF: reliefSeconds});
										},
										A2($elm$json$Json$Decode$field, 'date', $elm$json$Json$Decode$string));
								},
								A2($elm$json$Json$Decode$field, 'hour', $elm$json$Json$Decode$float));
						},
						A2($elm$json$Json$Decode$field, 'depthLimit', $elm$json$Json$Decode$float));
				},
				A2($elm$json$Json$Decode$field, 'patrolSeconds', $elm$json$Json$Decode$float));
		},
		A2(
			$elm$json$Json$Decode$field,
			'reliefSeconds',
			$elm$json$Json$Decode$oneOf(
				_List_fromArray(
					[
						$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
						A2($elm$json$Json$Decode$map, $elm$core$Maybe$Just, $elm$json$Json$Decode$float)
					])))));
var $author$project$WatchStrip$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2(
				{bi: '', cs: '', cM: $elm$core$Maybe$Nothing, cT: ''},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$WatchStrip$view,
		kC: F2(
			function (reading, _v1) {
				return _Utils_Tuple2(
					$author$project$WatchStrip$describe(reading),
					$elm$core$Platform$Cmd$none);
			}),
		lf: function (_v2) {
			return $author$project$WatchStrip$watchReading($elm$core$Basics$identity);
		}
	});
var $author$project$ViewHeader$before = {
	ci: 'LIVE FEED',
	cm: '',
	W: '032°',
	hg: 'OPTICAL OBSERVATION',
	cu: _List_fromArray(
		['330', '000', '030', '060', '090']),
	c2: false,
	c3: '',
	c4: false,
	c8: '',
	da: 'PERISCOPE RAISED · 6× OPTICS',
	df: false,
	b1: true
};
var $author$project$ViewHeader$view = function (model) {
	var r = A2($elm$core$Maybe$withDefault, $author$project$ViewHeader$before, model);
	return A2(
		$elm$html$Html$div,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$class('sight-header')
			]),
		_List_fromArray(
			[
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('view-top')
					]),
				_List_fromArray(
					[
						A2(
						$elm$html$Html$div,
						_List_Nil,
						_List_fromArray(
							[
								A2(
								$elm$html$Html$span,
								_List_fromArray(
									[
										$elm$html$Html$Attributes$class('live-dot')
									]),
								_List_Nil),
								$elm$html$Html$text(' '),
								A2(
								$elm$html$Html$b,
								_List_fromArray(
									[
										$elm$html$Html$Attributes$id('view-label')
									]),
								_List_fromArray(
									[
										$elm$html$Html$text(r.hg)
									])),
								A2(
								$elm$html$Html$small,
								_List_fromArray(
									[
										$elm$html$Html$Attributes$id('view-subtitle')
									]),
								_List_fromArray(
									[
										$elm$html$Html$text(r.da)
									])),
								A2(
								$elm$html$Html$small,
								_List_fromArray(
									[
										$elm$html$Html$Attributes$id('lamp-copy'),
										$elm$html$Html$Attributes$hidden(!r.df)
									]),
								_List_fromArray(
									[
										$elm$html$Html$text(r.cm)
									]))
							])),
						A2(
						$elm$html$Html$span,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$class('view-tag'),
								$elm$html$Html$Attributes$id('view-tag')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text(r.ci)
							]))
					])),
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('bow-readout'),
						$elm$html$Html$Attributes$class('bow-readout'),
						$elm$html$Html$Attributes$classList(
						_List_fromArray(
							[
								_Utils_Tuple2('hidden', !r.c4)
							]))
					]),
				_List_fromArray(
					[
						A2(
						$elm$html$Html$span,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('sight-bearings')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text(r.c3)
							])),
						$elm$html$Html$text(' '),
						A2(
						$elm$html$Html$span,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('sight-relative')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text(r.c8)
							])),
						$elm$html$Html$text(' '),
						A2(
						$elm$html$Html$span,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('sight-order'),
								$elm$html$Html$Attributes$hidden(!r.c2)
							]),
						_List_fromArray(
							[
								$elm$html$Html$text('SUB TURNING TO VIEW')
							]))
					])),
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('compass'),
						$elm$html$Html$Attributes$id('compass'),
						$elm$html$Html$Attributes$classList(
						_List_fromArray(
							[
								_Utils_Tuple2('hidden', !r.b1)
							]))
					]),
				A2(
					$elm$core$List$map,
					function (m) {
						return A2(
							$elm$html$Html$span,
							_List_Nil,
							_List_fromArray(
								[
									$elm$html$Html$text(m)
								]));
					},
					r.cu)),
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('look-heading'),
						$elm$html$Html$Attributes$id('look-heading'),
						$elm$html$Html$Attributes$classList(
						_List_fromArray(
							[
								_Utils_Tuple2('hidden', !r.b1)
							]))
					]),
				_List_fromArray(
					[
						$elm$html$Html$text(r.W)
					]))
			]));
};
var $author$project$ViewHeader$labels = F2(
	function (station, r) {
		if (!station.$) {
			switch (station.a) {
				case 6:
					return _Utils_Tuple2(
						'PHOTOGRAPHIC EVIDENCE',
						$elm$core$String$fromInt(r.ic) + ' ARCHIVED EXPOSURES');
				case 5:
					return _Utils_Tuple2(
						'DECK GUN',
						r.ed ? ('DU EXPLOSIVE · ' + ($elm$core$String$fromInt(r.hN) + (' ROUNDS · ' + (A2($author$project$Sim$Text$toFixed, 1, r.jp) + '° ELEVATION')))) : 'SURFACE TO MAN THE GUN');
				case 4:
					return _Utils_Tuple2(
						'CONNING TOWER',
						r.ed ? ('BINOCULARS · ' + (A2($author$project$Sim$Text$toFixed, 1, r.g7) + '× · DRAG TO LOOK AROUND')) : 'SURFACE TO GO TOPSIDE');
				case 0:
					return _Utils_Tuple2(
						'OPTICAL OBSERVATION',
						r.ed ? ('PERISCOPE · ' + ((r.iF ? 'LENS AWASH' : ($author$project$UiText$compass(r.fD) + '° RELATIVE')) + (' · ' + (A2($author$project$Sim$Text$toFixed, 0, 6 * r.g7) + '×')))) : 'OPTICS OFFLINE');
				case 1:
					return _Utils_Tuple2('ACOUSTIC OBSERVATION', 'BOW UP · DASHES: BEARING · DIAMONDS: RANGE');
				case 2:
					return _Utils_Tuple2(
						'NAVIGATION CHART',
						'NORTH UP · ' + (A2($author$project$Sim$Text$toFixed, 1, r.iy) + (r.ja ? '× · FOLLOWING SUB' : '× · FREE PAN')));
				default:
					return _Utils_Tuple2(
						'REMOTE INSPECTION',
						'ROV ' + ($elm$core$String$toUpper(r.iC) + (' · BATTERY ' + ($elm$core$String$fromInt(
							$elm$core$Basics$round(r.jl)) + '%'))));
			}
		} else {
			return _Utils_Tuple2('EXTERNAL ORBIT', 'DRAG TO ORBIT');
		}
	});
var $author$project$ViewHeader$describe = function (r) {
	var relative = A2($author$project$Sim$Math$remainder, r.fD + 540, 360) - 180;
	var station = $author$project$UiStation$fromKey(r.kb);
	var telegram = (r.ed && A2(
		$elm$core$List$member,
		station,
		_List_fromArray(
			[
				$elm$core$Maybe$Just(0),
				$elm$core$Maybe$Just(4)
			]))) ? r.iv : $elm$core$Maybe$Nothing;
	var spacing = _Utils_eq(
		station,
		$elm$core$Maybe$Just(3)) ? 15 : (7.5 / r.g7);
	var optical = A2(
		$elm$core$List$member,
		station,
		_List_fromArray(
			[
				$elm$core$Maybe$Just(0),
				$elm$core$Maybe$Just(4),
				$elm$core$Maybe$Just(5),
				$elm$core$Maybe$Just(3)
			]));
	var _v0 = A2($author$project$ViewHeader$labels, station, r);
	var label = _v0.a;
	var subtitle = _v0.b;
	return {
		ci: optical ? ((!r.ed) ? 'OFFLINE' : (r.aF ? 'FROZEN' : 'LIVE FEED')) : (_Utils_eq(
			station,
			$elm$core$Maybe$Just(2)) ? 'SECTOR 07' : 'HEADING UP'),
		cm: A2(
			$elm$core$Maybe$withDefault,
			'',
			A2(
				$elm$core$Maybe$map,
				function (message) {
					return $elm$core$String$toUpper(message.kz) + (' · TELEGRAM ' + ($elm$core$String$fromInt(message.ku) + (' · ' + ($elm$core$String$fromInt(message.hs) + '% COPIED'))));
				},
				telegram)),
		W: $author$project$UiText$compass(r.W) + '° TRUE',
		hg: label,
		cu: A2(
			$elm$core$List$map,
			function (index) {
				return $author$project$UiText$compass(r.W + (index * spacing));
			},
			_List_fromArray(
				[-2, -1, 0, 1, 2])),
		c2: r.js,
		c3: 'BOW ' + ($author$project$UiText$compass(r.kI) + ('° · VIEW ' + ($author$project$UiText$compass(r.jr) + '°'))),
		c4: _Utils_eq(
			station,
			$elm$core$Maybe$Just(0)) && r.ed,
		c8: _Utils_ap(
			A2(
				$author$project$Sim$Text$toFixed,
				0,
				$elm$core$Basics$abs(relative)),
			(relative < 0) ? '° PORT' : '° STARBOARD'),
		da: subtitle,
		df: !_Utils_eq(telegram, $elm$core$Maybe$Nothing),
		b1: optical && r.ed
	};
};
var $author$project$ViewHeader$headerReading = _Platform_incomingPort(
	'headerReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (scopeTurning) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (scopeBearing) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (gunElevation) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (droneBattery) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (chartFollow) {
											return A2(
												$elm$json$Json$Decode$andThen,
												function (scopeAngle) {
													return A2(
														$elm$json$Json$Decode$andThen,
														function (lensAwash) {
															return A2(
																$elm$json$Json$Decode$andThen,
																function (droneMode) {
																	return A2(
																		$elm$json$Json$Decode$andThen,
																		function (chartZoom) {
																			return A2(
																				$elm$json$Json$Decode$andThen,
																				function (telegram) {
																					return A2(
																						$elm$json$Json$Decode$andThen,
																						function (archived) {
																							return A2(
																								$elm$json$Json$Decode$andThen,
																								function (heading) {
																									return A2(
																										$elm$json$Json$Decode$andThen,
																										function (gunAmmo) {
																											return A2(
																												$elm$json$Json$Decode$andThen,
																												function (paused) {
																													return A2(
																														$elm$json$Json$Decode$andThen,
																														function (active) {
																															return A2(
																																$elm$json$Json$Decode$andThen,
																																function (zoom) {
																																	return A2(
																																		$elm$json$Json$Decode$andThen,
																																		function (view) {
																																			return A2(
																																				$elm$json$Json$Decode$andThen,
																																				function (look) {
																																					return $elm$json$Json$Decode$succeed(
																																						{W: look, kb: view, g7: zoom, ed: active, aF: paused, hN: gunAmmo, kI: heading, ic: archived, iv: telegram, iy: chartZoom, iC: droneMode, iF: lensAwash, fD: scopeAngle, ja: chartFollow, jl: droneBattery, jp: gunElevation, jr: scopeBearing, js: scopeTurning});
																																				},
																																				A2($elm$json$Json$Decode$field, 'look', $elm$json$Json$Decode$float));
																																		},
																																		A2($elm$json$Json$Decode$field, 'view', $elm$json$Json$Decode$string));
																																},
																																A2($elm$json$Json$Decode$field, 'zoom', $elm$json$Json$Decode$float));
																														},
																														A2($elm$json$Json$Decode$field, 'active', $elm$json$Json$Decode$bool));
																												},
																												A2($elm$json$Json$Decode$field, 'paused', $elm$json$Json$Decode$bool));
																										},
																										A2($elm$json$Json$Decode$field, 'gunAmmo', $elm$json$Json$Decode$int));
																								},
																								A2($elm$json$Json$Decode$field, 'heading', $elm$json$Json$Decode$float));
																						},
																						A2($elm$json$Json$Decode$field, 'archived', $elm$json$Json$Decode$int));
																				},
																				A2(
																					$elm$json$Json$Decode$field,
																					'telegram',
																					$elm$json$Json$Decode$oneOf(
																						_List_fromArray(
																							[
																								$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
																								A2(
																								$elm$json$Json$Decode$map,
																								$elm$core$Maybe$Just,
																								A2(
																									$elm$json$Json$Decode$andThen,
																									function (sender) {
																										return A2(
																											$elm$json$Json$Decode$andThen,
																											function (number) {
																												return A2(
																													$elm$json$Json$Decode$andThen,
																													function (copied) {
																														return $elm$json$Json$Decode$succeed(
																															{hs: copied, ku: number, kz: sender});
																													},
																													A2($elm$json$Json$Decode$field, 'copied', $elm$json$Json$Decode$int));
																											},
																											A2($elm$json$Json$Decode$field, 'number', $elm$json$Json$Decode$int));
																									},
																									A2($elm$json$Json$Decode$field, 'sender', $elm$json$Json$Decode$string)))
																							]))));
																		},
																		A2($elm$json$Json$Decode$field, 'chartZoom', $elm$json$Json$Decode$float));
																},
																A2($elm$json$Json$Decode$field, 'droneMode', $elm$json$Json$Decode$string));
														},
														A2($elm$json$Json$Decode$field, 'lensAwash', $elm$json$Json$Decode$bool));
												},
												A2($elm$json$Json$Decode$field, 'scopeAngle', $elm$json$Json$Decode$float));
										},
										A2($elm$json$Json$Decode$field, 'chartFollow', $elm$json$Json$Decode$bool));
								},
								A2($elm$json$Json$Decode$field, 'droneBattery', $elm$json$Json$Decode$float));
						},
						A2($elm$json$Json$Decode$field, 'gunElevation', $elm$json$Json$Decode$float));
				},
				A2($elm$json$Json$Decode$field, 'scopeBearing', $elm$json$Json$Decode$float));
		},
		A2($elm$json$Json$Decode$field, 'scopeTurning', $elm$json$Json$Decode$bool)));
var $author$project$ViewHeader$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2($elm$core$Maybe$Nothing, $elm$core$Platform$Cmd$none);
		},
		kb: $author$project$ViewHeader$view,
		kC: F2(
			function (reading, _v1) {
				return _Utils_Tuple2(
					$elm$core$Maybe$Just(
						$author$project$ViewHeader$describe(reading)),
					$elm$core$Platform$Cmd$none);
			}),
		lf: function (_v2) {
			return $author$project$ViewHeader$headerReading($elm$core$Basics$identity);
		}
	});
var $author$project$StationNav$Read = function (a) {
	return {$: 0, a: a};
};
var $elm$html$Html$nav = _VirtualDom_node('nav');
var $author$project$StationNav$tab = function (station) {
	switch (station) {
		case 0:
			return {hg: 'PERISCOPE', km: 'Scope'};
		case 1:
			return {hg: 'SONAR', km: 'Sonar'};
		case 2:
			return {hg: 'CHART', km: 'Chart'};
		case 3:
			return {hg: 'DRONE', km: 'ROV'};
		case 4:
			return {hg: 'CONNING TOWER', km: 'Tower'};
		case 5:
			return {hg: 'DECK GUN', km: 'Gun'};
		default:
			return {hg: 'PHOTOS', km: 'Photos'};
	}
};
var $author$project$StationNav$Choose = function (a) {
	return {$: 1, a: a};
};
var $author$project$UiNavigation$StationView = function (a) {
	return {$: 0, a: a};
};
var $author$project$StationNav$stationButton = F4(
	function (current, reading, index, station) {
		var unavailable = ((!station) && (!reading.gm)) || ((station === 3) && (!reading.f_));
		var active = _Utils_eq(
			current,
			$author$project$UiNavigation$StationView(station));
		var spec = $author$project$StationNav$tab(station);
		var lost = (station === 3) && reading.eE;
		var key = $author$project$UiStation$key(station);
		return A2(
			$elm$html$Html$button,
			_List_fromArray(
				[
					A2($elm$html$Html$Attributes$attribute, 'data-view', key),
					A2($elm$html$Html$Attributes$attribute, 'data-short', spec.km),
					A2(
					$elm$html$Html$Attributes$attribute,
					'aria-pressed',
					active ? 'true' : 'false'),
					$elm$html$Html$Attributes$classList(
					_List_fromArray(
						[
							_Utils_Tuple2('active', active),
							_Utils_Tuple2('hidden', unavailable),
							_Utils_Tuple2('damaged', lost)
						])),
					$elm$html$Html$Events$onClick(
					$author$project$StationNav$Choose(station))
				]),
			_Utils_ap(
				_List_fromArray(
					[
						A2(
						$elm$html$Html$span,
						_List_Nil,
						_List_fromArray(
							[
								$elm$html$Html$text(
								'0' + $elm$core$String$fromInt(index + 1))
							])),
						$elm$html$Html$text(
						lost ? ' DRONE LOST' : (' ' + spec.hg))
					]),
				(!station) ? _List_fromArray(
					[
						A2(
						$elm$html$Html$span,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$class('wide-label')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text(' & CONTROLS')
							]))
					]) : _List_Nil));
	});
var $author$project$StationNav$view = function (model) {
	return A2(
		$elm$html$Html$nav,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$class('stations'),
				A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Stations')
			]),
		A2(
			$elm$core$List$indexedMap,
			A2($author$project$StationNav$stationButton, model.bX.ed, model.O),
			$author$project$UiStation$all));
};
var $author$project$UiNavigation$key = function (view) {
	if (!view.$) {
		var station = view.a;
		return $author$project$UiStation$key(station);
	} else {
		return 'orbit';
	}
};
var $author$project$UiNavigation$Stay = {$: 0};
var $elm$core$Maybe$map2 = F3(
	function (func, ma, mb) {
		if (ma.$ === 1) {
			return $elm$core$Maybe$Nothing;
		} else {
			var a = ma.a;
			if (mb.$ === 1) {
				return $elm$core$Maybe$Nothing;
			} else {
				var b = mb.a;
				return $elm$core$Maybe$Just(
					A2(func, a, b));
			}
		}
	});
var $author$project$UiNavigation$Begin = function (a) {
	return {$: 1, a: a};
};
var $author$project$UiNavigation$Select = function (a) {
	return {$: 0, a: a};
};
var $author$project$UiNavigation$Restore = F2(
	function (a, b) {
		return {$: 2, a: a, b: b};
	});
var $author$project$UiNavigation$Orbit = {$: 1};
var $author$project$UiNavigation$fromKey = function (name) {
	return (name === 'orbit') ? $elm$core$Maybe$Just($author$project$UiNavigation$Orbit) : A2(
		$elm$core$Maybe$map,
		$author$project$UiNavigation$StationView,
		$author$project$UiStation$fromKey(name));
};
var $author$project$UiNavigation$SetPause = function (a) {
	return {$: 6, a: a};
};
var $author$project$UiNavigation$ScopeLost = {$: 4};
var $author$project$UiNavigation$ToggleOrbit = {$: 3};
var $author$project$UiNavigation$TogglePause = {$: 5};
var $author$project$StationNav$intent = function (r) {
	var _v0 = r.hr;
	switch (_v0) {
		case 'select':
			return A2(
				$elm$core$Maybe$map,
				$author$project$UiNavigation$Select,
				$author$project$UiNavigation$fromKey(r.kb));
		case 'begin':
			return $elm$core$Maybe$Just(
				$author$project$UiNavigation$Begin(r.iu));
		case 'restore':
			return A3(
				$elm$core$Maybe$map2,
				$author$project$UiNavigation$Restore,
				$author$project$UiNavigation$fromKey(r.kb),
				$author$project$UiStation$fromKey(r.bR));
		case 'orbit':
			return $elm$core$Maybe$Just($author$project$UiNavigation$ToggleOrbit);
		case 'scope-lost':
			return $elm$core$Maybe$Just($author$project$UiNavigation$ScopeLost);
		case 'toggle-pause':
			return $elm$core$Maybe$Just($author$project$UiNavigation$TogglePause);
		case 'pause':
			return $elm$core$Maybe$Just(
				$author$project$UiNavigation$SetPause(r.aF));
		default:
			return $elm$core$Maybe$Nothing;
	}
};
var $author$project$UiNavigation$Switch = function (a) {
	return {$: 1, a: a};
};
var $author$project$UiNavigation$select = F3(
	function (availability, requested, state) {
		return (_Utils_eq(
			requested,
			$author$project$UiNavigation$StationView(3)) && (!availability.bb)) ? {bp: state, cD: $author$project$UiNavigation$Stay} : {
			bp: _Utils_update(
				state,
				{
					ed: (_Utils_eq(
						requested,
						$author$project$UiNavigation$StationView(0)) && (!availability.cx)) ? $author$project$UiNavigation$StationView(4) : requested
				}),
			cD: $author$project$UiNavigation$Switch(requested)
		};
	});
var $author$project$UiNavigation$Fallback = {$: 4};
var $author$project$UiNavigation$EnterOrbit = {$: 2};
var $author$project$UiNavigation$LeaveOrbit = function (a) {
	return {$: 3, a: a};
};
var $author$project$UiNavigation$restoreView = F2(
	function (scene, view) {
		return (scene || A2(
			$elm$core$List$member,
			view,
			_List_fromArray(
				[
					$author$project$UiNavigation$StationView(1),
					$author$project$UiNavigation$StationView(2),
					$author$project$UiNavigation$StationView(6)
				]))) ? view : $author$project$UiNavigation$StationView(1);
	});
var $author$project$UiNavigation$PauseChanged = {$: 5};
var $author$project$UiNavigation$update = F3(
	function (availability, intent, state) {
		switch (intent.$) {
			case 0:
				var requested = intent.a;
				return A3($author$project$UiNavigation$select, availability, requested, state);
			case 1:
				var surfaced = intent.a;
				var preferred = surfaced ? $author$project$UiNavigation$StationView(4) : $author$project$UiNavigation$StationView(0);
				return A3(
					$author$project$UiNavigation$select,
					availability,
					A2($author$project$UiNavigation$restoreView, availability.kk, preferred),
					state);
			case 2:
				var saved = intent.a;
				var previous = intent.b;
				return A3(
					$author$project$UiNavigation$select,
					availability,
					A2($author$project$UiNavigation$restoreView, availability.kk, saved),
					_Utils_update(
						state,
						{bR: previous}));
			case 3:
				var _v1 = state.ed;
				if (_v1.$ === 1) {
					var preferred = $author$project$UiNavigation$StationView(state.bR);
					var next = A3($author$project$UiNavigation$select, availability, preferred, state);
					return {
						bp: next.bp,
						cD: _Utils_eq(next.cD, $author$project$UiNavigation$Stay) ? $author$project$UiNavigation$LeaveOrbit($elm$core$Maybe$Nothing) : $author$project$UiNavigation$LeaveOrbit(
							$elm$core$Maybe$Just(preferred))
					};
				} else {
					var station = _v1.a;
					return (availability.kk && availability.kL) ? {
						bp: _Utils_update(
							state,
							{ed: $author$project$UiNavigation$Orbit, bR: station}),
						cD: $author$project$UiNavigation$EnterOrbit
					} : {bp: state, cD: $author$project$UiNavigation$Stay};
				}
			case 4:
				return (_Utils_eq(
					state.ed,
					$author$project$UiNavigation$StationView(0)) && (!availability.cx)) ? {
					bp: _Utils_update(
						state,
						{
							ed: $author$project$UiNavigation$StationView(4)
						}),
					cD: $author$project$UiNavigation$Fallback
				} : {bp: state, cD: $author$project$UiNavigation$Stay};
			case 5:
				return {
					bp: _Utils_update(
						state,
						{aF: !state.aF}),
					cD: $author$project$UiNavigation$PauseChanged
				};
			default:
				var paused = intent.a;
				return {
					bp: _Utils_update(
						state,
						{aF: paused}),
					cD: $author$project$UiNavigation$PauseChanged
				};
		}
	});
var $author$project$StationNav$apply = F2(
	function (request, current) {
		var result = function () {
			var _v2 = $author$project$StationNav$intent(request);
			if (!_v2.$) {
				var next = _v2.a;
				return A3($author$project$UiNavigation$update, request.dc, next, current);
			} else {
				return {bp: current, cD: $author$project$UiNavigation$Stay};
			}
		}();
		var _v0 = function () {
			var _v1 = result.cD;
			switch (_v1.$) {
				case 0:
					return _Utils_Tuple2('stay', $elm$core$Maybe$Nothing);
				case 1:
					var requested = _v1.a;
					return _Utils_Tuple2(
						'switch',
						$elm$core$Maybe$Just(
							$author$project$UiNavigation$key(requested)));
				case 2:
					return _Utils_Tuple2(
						'enter-orbit',
						$elm$core$Maybe$Just('orbit'));
				case 3:
					var requested = _v1.a;
					return _Utils_Tuple2(
						'leave-orbit',
						A2($elm$core$Maybe$map, $author$project$UiNavigation$key, requested));
				case 4:
					return _Utils_Tuple2('fallback', $elm$core$Maybe$Nothing);
				default:
					return _Utils_Tuple2('pause', $elm$core$Maybe$Nothing);
			}
		}();
		var effect = _v0.a;
		var zoom = _v0.b;
		return _Utils_Tuple2(
			result.bp,
			{
				dE: request.dE,
				kb: $author$project$UiNavigation$key(result.bp.ed),
				g7: zoom,
				cD: effect,
				aF: result.bp.aF,
				bR: $author$project$UiStation$key(result.bp.bR)
			});
	});
var $author$project$StationSave$finite = A2(
	$author$project$Sim$SaveCodec$checked,
	function (n) {
		return !($elm$core$Basics$isNaN(n) || $elm$core$Basics$isInfinite(n));
	},
	$elm$json$Json$Decode$float);
var $elm$json$Json$Decode$nullable = function (decoder) {
	return $elm$json$Json$Decode$oneOf(
		_List_fromArray(
			[
				$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
				A2($elm$json$Json$Decode$map, $elm$core$Maybe$Just, decoder)
			]));
};
var $author$project$StationSave$area = A2(
	$elm$json$Json$Decode$at,
	_List_fromArray(
		['chart', 'reconArea']),
	$elm$json$Json$Decode$nullable(
		A2(
			$author$project$Sim$SaveCodec$require,
			A2($elm$json$Json$Decode$field, 'size', $author$project$StationSave$finite),
			A2(
				$author$project$Sim$SaveCodec$require,
				A2($elm$json$Json$Decode$field, 'y', $author$project$StationSave$finite),
				A2(
					$author$project$Sim$SaveCodec$require,
					$author$project$Sim$SaveCodec$object,
					A2($elm$json$Json$Decode$field, 'x', $author$project$StationSave$finite))))));
var $author$project$StationSave$within = F2(
	function (lo, hi) {
		return A2(
			$author$project$Sim$SaveCodec$checked,
			function (n) {
				return (_Utils_cmp(lo, n) < 1) && (_Utils_cmp(n, hi) < 1);
			},
			$author$project$StationSave$finite);
	});
var $author$project$StationGeometry$orbitLimits = {d4: 1.28, kJ: 120, ae: 37, lk: 8};
var $author$project$StationSave$orbit = function (active) {
	var camera = A2(
		$author$project$Sim$SaveCodec$require,
		A2(
			$elm$json$Json$Decode$field,
			'distance',
			A2($author$project$StationSave$within, $author$project$StationGeometry$orbitLimits.lk, $author$project$StationGeometry$orbitLimits.kJ)),
		A2(
			$author$project$Sim$SaveCodec$require,
			A2(
				$elm$json$Json$Decode$field,
				'pitch',
				A2($author$project$StationSave$within, -$author$project$StationGeometry$orbitLimits.d4, $author$project$StationGeometry$orbitLimits.d4)),
			A2(
				$author$project$Sim$SaveCodec$require,
				$author$project$Sim$SaveCodec$object,
				A2($elm$json$Json$Decode$field, 'yaw', $author$project$StationSave$finite))));
	return A2(
		$elm$json$Json$Decode$field,
		'orbit',
		A2(
			$author$project$Sim$SaveCodec$checked,
			function (saved) {
				return (!_Utils_eq(active, $author$project$UiNavigation$Orbit)) || (!_Utils_eq(saved, $elm$core$Maybe$Nothing));
			},
			$elm$json$Json$Decode$nullable(camera)));
};
var $author$project$StationSave$view = A2(
	$elm$json$Json$Decode$andThen,
	function (key) {
		var _v0 = $author$project$UiNavigation$fromKey(key);
		if (!_v0.$) {
			var active = _v0.a;
			return $elm$json$Json$Decode$succeed(active);
		} else {
			return $elm$json$Json$Decode$fail('Unknown station');
		}
	},
	$elm$json$Json$Decode$string);
var $author$project$StationSave$chart = A2(
	$author$project$Sim$SaveCodec$require,
	A2(
		$elm$json$Json$Decode$field,
		'zoom',
		A2($author$project$StationSave$within, 0.25, 128)),
	A2(
		$author$project$Sim$SaveCodec$require,
		A2($elm$json$Json$Decode$field, 'y', $author$project$StationSave$finite),
		A2(
			$author$project$Sim$SaveCodec$require,
			A2($elm$json$Json$Decode$field, 'x', $author$project$StationSave$finite),
			A2(
				$author$project$Sim$SaveCodec$require,
				$author$project$Sim$SaveCodec$object,
				A2($elm$json$Json$Decode$field, 'follow', $elm$json$Json$Decode$bool)))));
var $author$project$StationSave$oneOf = function (choices) {
	return $author$project$Sim$SaveCodec$checked(
		function (value) {
			return A2($elm$core$List$member, value, choices);
		});
};
var $author$project$StationSave$profile = A2(
	$author$project$StationSave$oneOf,
	_List_fromArray(
		['survey', 'detail']),
	$elm$json$Json$Decode$string);
var $author$project$StationGeometry$opticalZoomLimit = function (view) {
	_v0$3:
	while (true) {
		if (!view.$) {
			switch (view.a) {
				case 4:
					return 48;
				case 0:
					return 4;
				case 5:
					return 5;
				default:
					break _v0$3;
			}
		} else {
			break _v0$3;
		}
	}
	return 1;
};
var $author$project$StationSave$validZoom = function (_v0) {
	var key = _v0.a;
	var zoom = _v0.b;
	var _v1 = $author$project$UiNavigation$fromKey(key);
	if (!_v1.$) {
		var active = _v1.a;
		return (1 <= zoom) && (_Utils_cmp(
			zoom,
			$author$project$StationGeometry$opticalZoomLimit(active)) < 1);
	} else {
		return false;
	}
};
var $author$project$StationSave$sonarRanges = _List_fromArray(
	[1500, 3000, 6000]);
var $author$project$StationSave$settings = A2(
	$author$project$Sim$SaveCodec$require,
	A2(
		$elm$json$Json$Decode$field,
		'papers',
		A2(
			$author$project$Sim$SaveCodec$checked,
			function (papers) {
				return $elm$core$List$length(papers) <= 4;
			},
			$elm$json$Json$Decode$list($elm$json$Json$Decode$value))),
	A2(
		$author$project$Sim$SaveCodec$require,
		A2(
			$elm$json$Json$Decode$at,
			_List_fromArray(
				['profiles', 'painter']),
			$author$project$StationSave$profile),
		A2(
			$author$project$Sim$SaveCodec$require,
			A2(
				$elm$json$Json$Decode$at,
				_List_fromArray(
					['profiles', 'scribbler']),
				$author$project$StationSave$profile),
			A2(
				$author$project$Sim$SaveCodec$require,
				A2($elm$json$Json$Decode$field, 'profiles', $author$project$Sim$SaveCodec$object),
				A2(
					$author$project$Sim$SaveCodec$require,
					A2(
						$elm$json$Json$Decode$field,
						'sonarRange',
						A2($author$project$StationSave$oneOf, $author$project$StationSave$sonarRanges, $author$project$StationSave$finite)),
					A2(
						$author$project$Sim$SaveCodec$require,
						A2(
							$elm$json$Json$Decode$field,
							'instrument',
							A2(
								$author$project$StationSave$oneOf,
								_List_fromArray(
									['bearings', 'scribbler', 'painter']),
								$elm$json$Json$Decode$string)),
						A2(
							$author$project$Sim$SaveCodec$require,
							A2(
								$elm$json$Json$Decode$field,
								'zooms',
								A2(
									$author$project$Sim$SaveCodec$checked,
									$elm$core$List$all($author$project$StationSave$validZoom),
									$elm$json$Json$Decode$keyValuePairs($author$project$StationSave$finite))),
							A2(
								$author$project$Sim$SaveCodec$require,
								A2($elm$json$Json$Decode$field, 'chart', $author$project$StationSave$chart),
								A2(
									$author$project$Sim$SaveCodec$require,
									A2(
										$elm$json$Json$Decode$field,
										'selected',
										$elm$json$Json$Decode$nullable($elm$json$Json$Decode$string)),
									A2(
										$author$project$Sim$SaveCodec$require,
										A2($elm$json$Json$Decode$field, 'sound', $elm$json$Json$Decode$bool),
										A2(
											$author$project$Sim$SaveCodec$require,
											A2($elm$json$Json$Decode$field, 'paused', $elm$json$Json$Decode$bool),
											A2(
												$author$project$Sim$SaveCodec$require,
												A2(
													$elm$json$Json$Decode$field,
													'rate',
													A2(
														$author$project$StationSave$oneOf,
														A2($elm$core$List$map, $elm$core$Basics$toFloat, $author$project$UiTime$rates),
														$author$project$StationSave$finite)),
												A2(
													$author$project$Sim$SaveCodec$require,
													A2(
														$elm$json$Json$Decode$field,
														'previousView',
														A2(
															$author$project$Sim$SaveCodec$checked,
															function (name) {
																return !_Utils_eq(
																	$author$project$UiStation$fromKey(name),
																	$elm$core$Maybe$Nothing);
															},
															$elm$json$Json$Decode$string)),
													A2(
														$author$project$Sim$SaveCodec$require,
														$author$project$Sim$SaveCodec$object,
														A2($elm$json$Json$Decode$field, 'view', $author$project$StationSave$view)))))))))))))));
var $author$project$StationSave$problem = function (snapshot) {
	var _v0 = A2($elm$json$Json$Decode$decodeValue, $author$project$StationSave$settings, snapshot);
	if (_v0.$ === 1) {
		return $elm$core$Maybe$Just('station settings');
	} else {
		var active = _v0.a;
		var _v1 = A2(
			$elm$json$Json$Decode$decodeValue,
			$author$project$StationSave$orbit(active),
			snapshot);
		if (_v1.$ === 1) {
			return $elm$core$Maybe$Just('orbit camera');
		} else {
			var _v2 = A2($elm$json$Json$Decode$decodeValue, $author$project$StationSave$area, snapshot);
			if (_v2.$ === 1) {
				return $elm$core$Maybe$Just('chart area');
			} else {
				return $elm$core$Maybe$Nothing;
			}
		}
	}
};
var $author$project$StationNav$stationChosen = _Platform_outgoingPort('stationChosen', $elm$json$Json$Encode$string);
var $author$project$StationNav$stationChanged = _Platform_outgoingPort(
	'stationChanged',
	function ($) {
		return $elm$json$Json$Encode$object(
			_List_fromArray(
				[
					_Utils_Tuple2(
					'id',
					$elm$json$Json$Encode$int($.dE)),
					_Utils_Tuple2(
					'view',
					$elm$json$Json$Encode$string($.kb)),
					_Utils_Tuple2(
					'zoom',
					function ($) {
						return A3($elm$core$Maybe$destruct, $elm$json$Json$Encode$null, $elm$json$Json$Encode$string, $);
					}($.g7)),
					_Utils_Tuple2(
					'effect',
					$elm$json$Json$Encode$string($.cD)),
					_Utils_Tuple2(
					'paused',
					$elm$json$Json$Encode$bool($.aF)),
					_Utils_Tuple2(
					'previous',
					$elm$json$Json$Encode$string($.bR))
				]));
	});
var $author$project$StationNav$stationValidated = _Platform_outgoingPort(
	'stationValidated',
	function ($) {
		return $elm$json$Json$Encode$object(
			_List_fromArray(
				[
					_Utils_Tuple2(
					'id',
					$elm$json$Json$Encode$int($.dE)),
					_Utils_Tuple2(
					'problem',
					function ($) {
						return A3($elm$core$Maybe$destruct, $elm$json$Json$Encode$null, $elm$json$Json$Encode$string, $);
					}($.hZ))
				]));
	});
var $author$project$StationNav$update = F2(
	function (msg, model) {
		switch (msg.$) {
			case 0:
				var next = msg.a;
				return _Utils_Tuple2(
					_Utils_update(
						model,
						{O: next}),
					$elm$core$Platform$Cmd$none);
			case 1:
				var station = msg.a;
				return _Utils_Tuple2(
					model,
					$author$project$StationNav$stationChosen(
						$author$project$UiStation$key(station)));
			case 3:
				var request = msg.a;
				return _Utils_Tuple2(
					model,
					$author$project$StationNav$stationValidated(
						{
							dE: request.dE,
							hZ: $author$project$StationSave$problem(request.it)
						}));
			default:
				var request = msg.a;
				var _v1 = A2($author$project$StationNav$apply, request, model.bX);
				var next = _v1.a;
				var change = _v1.b;
				return _Utils_Tuple2(
					_Utils_update(
						model,
						{bX: next}),
					$author$project$StationNav$stationChanged(change));
		}
	});
var $author$project$UiNavigation$initial = function (scene) {
	return {
		ed: $author$project$UiNavigation$StationView(
			scene ? 0 : 1),
		aF: false,
		bR: 0
	};
};
var $author$project$StationNav$Navigate = function (a) {
	return {$: 2, a: a};
};
var $author$project$StationNav$Validate = function (a) {
	return {$: 3, a: a};
};
var $author$project$StationNav$validateStation = _Platform_incomingPort(
	'validateStation',
	A2(
		$elm$json$Json$Decode$andThen,
		function (snapshot) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (id) {
					return $elm$json$Json$Decode$succeed(
						{dE: id, it: snapshot});
				},
				A2($elm$json$Json$Decode$field, 'id', $elm$json$Json$Decode$int));
		},
		A2($elm$json$Json$Decode$field, 'snapshot', $elm$json$Json$Decode$value)));
var $author$project$StationNav$stationRequested = _Platform_incomingPort(
	'stationRequested',
	A2(
		$elm$json$Json$Decode$andThen,
		function (available) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (surfaced) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (previous) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (paused) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (action) {
											return A2(
												$elm$json$Json$Decode$andThen,
												function (view) {
													return A2(
														$elm$json$Json$Decode$andThen,
														function (id) {
															return $elm$json$Json$Decode$succeed(
																{dE: id, kb: view, hr: action, aF: paused, bR: previous, iu: surfaced, dc: available});
														},
														A2($elm$json$Json$Decode$field, 'id', $elm$json$Json$Decode$int));
												},
												A2($elm$json$Json$Decode$field, 'view', $elm$json$Json$Decode$string));
										},
										A2($elm$json$Json$Decode$field, 'action', $elm$json$Json$Decode$string));
								},
								A2($elm$json$Json$Decode$field, 'paused', $elm$json$Json$Decode$bool));
						},
						A2($elm$json$Json$Decode$field, 'previous', $elm$json$Json$Decode$string));
				},
				A2($elm$json$Json$Decode$field, 'surfaced', $elm$json$Json$Decode$bool));
		},
		A2(
			$elm$json$Json$Decode$field,
			'available',
			A2(
				$elm$json$Json$Decode$andThen,
				function (canOrbit) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (scope) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (scene) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (rov) {
											return $elm$json$Json$Decode$succeed(
												{bb: rov, kk: scene, cx: scope, kL: canOrbit});
										},
										A2($elm$json$Json$Decode$field, 'rov', $elm$json$Json$Decode$bool));
								},
								A2($elm$json$Json$Decode$field, 'scene', $elm$json$Json$Decode$bool));
						},
						A2($elm$json$Json$Decode$field, 'scope', $elm$json$Json$Decode$bool));
				},
				A2($elm$json$Json$Decode$field, 'canOrbit', $elm$json$Json$Decode$bool)))));
var $author$project$StationNav$stationNavReading = _Platform_incomingPort(
	'stationNavReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (scopeAvailable) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (rovAvailable) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (rovLost) {
							return $elm$json$Json$Decode$succeed(
								{eE: rovLost, f_: rovAvailable, gm: scopeAvailable});
						},
						A2($elm$json$Json$Decode$field, 'rovLost', $elm$json$Json$Decode$bool));
				},
				A2($elm$json$Json$Decode$field, 'rovAvailable', $elm$json$Json$Decode$bool));
		},
		A2($elm$json$Json$Decode$field, 'scopeAvailable', $elm$json$Json$Decode$bool)));
var $author$project$StationNav$main = $elm$browser$Browser$element(
	{
		j8: function (scene) {
			return _Utils_Tuple2(
				{
					O: {eE: false, f_: true, gm: true},
					bX: $author$project$UiNavigation$initial(scene)
				},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$StationNav$view,
		kC: $author$project$StationNav$update,
		lf: function (_v0) {
			return $elm$core$Platform$Sub$batch(
				_List_fromArray(
					[
						$author$project$StationNav$stationNavReading($author$project$StationNav$Read),
						$author$project$StationNav$stationRequested($author$project$StationNav$Navigate),
						$author$project$StationNav$validateStation($author$project$StationNav$Validate)
					]));
		}
	});
var $author$project$SonarTools$Read = function (a) {
	return {$: 0, a: a};
};
var $author$project$SonarTools$Give = F2(
	function (a, b) {
		return {$: 1, a: a, b: b};
	});
var $author$project$SonarTools$ariaBool = function (b) {
	return b ? 'true' : 'false';
};
var $author$project$SonarTools$profiles = _List_fromArray(
	[
		_Utils_Tuple2('survey', 'Survey · wide / quiet'),
		_Utils_Tuple2('detail', 'Detail · fast / louder')
	]);
var $author$project$SonarTools$view = function (r) {
	var im = r.cH;
	return A2(
		$elm$html$Html$div,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$id('sonar-tools'),
				$elm$html$Html$Attributes$classList(
				_List_fromArray(
					[
						_Utils_Tuple2('hidden', !r.ax)
					]))
			]),
		_List_fromArray(
			[
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('imager-controls'),
						$elm$html$Html$Attributes$hidden(!r.ad)
					]),
				_List_fromArray(
					[
						A2(
						$elm$html$Html$select,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('imager-profile'),
								A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Sonar imaging profile'),
								A2(
								$elm$html$Html$Events$on,
								'change',
								A2(
									$elm$json$Json$Decode$map,
									$author$project$SonarTools$Give('profile'),
									A2(
										$elm$json$Json$Decode$at,
										_List_fromArray(
											['target', 'value']),
										$elm$json$Json$Decode$string)))
							]),
						A2(
							$elm$core$List$map,
							function (_v0) {
								var v = _v0.a;
								var label = _v0.b;
								return A2(
									$elm$html$Html$option,
									_List_fromArray(
										[
											$elm$html$Html$Attributes$value(v),
											$elm$html$Html$Attributes$selected(
											_Utils_eq(v, im.aN))
										]),
									_List_fromArray(
										[
											$elm$html$Html$text(label)
										]));
							},
							$author$project$SonarTools$profiles)),
						A2(
						$elm$html$Html$button,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$type_('button'),
								$elm$html$Html$Attributes$id('imager-transmit'),
								A2(
								$elm$html$Html$Attributes$attribute,
								'aria-pressed',
								$author$project$SonarTools$ariaBool(im.b6)),
								$elm$html$Html$Attributes$disabled(!im.a9),
								$elm$html$Html$Events$onClick(
								A2($author$project$SonarTools$Give, 'transmit', ''))
							]),
						_List_fromArray(
							[
								$elm$html$Html$text(
								im.b6 ? 'Stop scan' : 'Start scan')
							])),
						A2(
						$elm$html$Html$button,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$type_('button'),
								$elm$html$Html$Attributes$id('imager-clear'),
								A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Clear this Scribbler strip'),
								$elm$html$Html$Attributes$hidden(!im.al),
								$elm$html$Html$Events$onClick(
								A2($author$project$SonarTools$Give, 'clear', ''))
							]),
						_List_fromArray(
							[
								$elm$html$Html$text('Clear')
							])),
						A2(
						$elm$html$Html$button,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$type_('button'),
								$elm$html$Html$Attributes$id('imager-live'),
								A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Return to live strip'),
								$elm$html$Html$Attributes$hidden(!(im.al && (r.ad && im.aO))),
								$elm$html$Html$Events$onClick(
								A2($author$project$SonarTools$Give, 'live', ''))
							]),
						_List_fromArray(
							[
								$elm$html$Html$text('Live')
							]))
					])),
				A2(
				$elm$html$Html$button,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$type_('button'),
						$elm$html$Html$Attributes$id('mobile-ping'),
						$elm$html$Html$Attributes$hidden(r.ad),
						$elm$html$Html$Attributes$disabled(!r.a0),
						$elm$html$Html$Events$onClick(
						A2($author$project$SonarTools$Give, 'ping', ''))
					]),
				_List_fromArray(
					[
						$elm$html$Html$text(r.co)
					])),
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('sonar-ranges'),
						A2($elm$html$Html$Attributes$attribute, 'role', 'group'),
						A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Sonar plot range'),
						$elm$html$Html$Attributes$hidden(r.ad)
					]),
				A2(
					$elm$core$List$map,
					function (range) {
						return A2(
							$elm$html$Html$button,
							_List_fromArray(
								[
									$elm$html$Html$Attributes$type_('button'),
									A2(
									$elm$html$Html$Attributes$attribute,
									'data-sonar-range',
									$elm$core$String$fromInt(range.aA)),
									A2(
									$elm$html$Html$Attributes$attribute,
									'aria-pressed',
									$author$project$SonarTools$ariaBool(
										_Utils_eq(range.aA, r.hm))),
									$elm$html$Html$Events$onClick(
									A2(
										$author$project$SonarTools$Give,
										'range',
										$elm$core$String$fromInt(range.aA)))
								]),
							_List_fromArray(
								[
									$elm$html$Html$text(range.hg)
								]));
					},
					r.aG))
			]));
};
var $author$project$SonarTools$describe = function (r) {
	var transmitting = function () {
		var _v0 = r.i6;
		switch (_v0) {
			case 'scribbler':
				return r.d5.al;
			case 'painter':
				return r.d5.hV;
			default:
				return false;
		}
	}();
	var scribbler = r.i6 === 'scribbler';
	var shown = _Utils_eq(
		$author$project$UiStation$fromKey(r.kb),
		$elm$core$Maybe$Just(1));
	var imaging = shown && (r.i6 !== 'bearings');
	return {
		co: (r.c6 > 0) ? ('PING · ' + ($elm$core$String$fromInt(
			$elm$core$Basics$ceiling(r.c6)) + ' s')) : 'ACTIVE PING',
		hm: r.hm,
		ax: shown,
		cH: {aN: r.aN, aO: scribbler && (imaging && r.aO), al: scribbler, b6: transmitting, a9: r.a9},
		aG: A2(
			$elm$core$List$map,
			function (n) {
				return {
					hg: $elm$core$String$fromFloat(n / 1000) + ' km',
					aA: n
				};
			},
			r.aG),
		ad: imaging,
		a0: r.a0
	};
};
var $author$project$SonarTools$sonarToolsOrder = _Platform_outgoingPort(
	'sonarToolsOrder',
	function ($) {
		return $elm$json$Json$Encode$object(
			_List_fromArray(
				[
					_Utils_Tuple2(
					'kind',
					$elm$json$Json$Encode$string($.dL)),
					_Utils_Tuple2(
					'value',
					$elm$json$Json$Encode$string($.aA))
				]));
	});
var $author$project$SonarTools$update = F2(
	function (msg, model) {
		if (!msg.$) {
			var r = msg.a;
			return _Utils_Tuple2(
				$author$project$SonarTools$describe(r),
				$elm$core$Platform$Cmd$none);
		} else {
			var kind = msg.a;
			var v = msg.b;
			return _Utils_Tuple2(
				model,
				$author$project$SonarTools$sonarToolsOrder(
					{dL: kind, aA: v}));
		}
	});
var $author$project$SonarTools$sonarToolsReading = _Platform_incomingPort(
	'sonarToolsReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (transmitEnabled) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (pingEnabled) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (instrument) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (cooldown) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (browsing) {
											return A2(
												$elm$json$Json$Decode$andThen,
												function (profile) {
													return A2(
														$elm$json$Json$Decode$andThen,
														function (ranges) {
															return A2(
																$elm$json$Json$Decode$andThen,
																function (scans) {
																	return A2(
																		$elm$json$Json$Decode$andThen,
																		function (range) {
																			return A2(
																				$elm$json$Json$Decode$andThen,
																				function (view) {
																					return $elm$json$Json$Decode$succeed(
																						{kb: view, hm: range, d5: scans, aG: ranges, aN: profile, aO: browsing, c6: cooldown, i6: instrument, a0: pingEnabled, a9: transmitEnabled});
																				},
																				A2($elm$json$Json$Decode$field, 'view', $elm$json$Json$Decode$string));
																		},
																		A2($elm$json$Json$Decode$field, 'range', $elm$json$Json$Decode$int));
																},
																A2(
																	$elm$json$Json$Decode$field,
																	'scans',
																	A2(
																		$elm$json$Json$Decode$andThen,
																		function (scribbler) {
																			return A2(
																				$elm$json$Json$Decode$andThen,
																				function (painter) {
																					return $elm$json$Json$Decode$succeed(
																						{hV: painter, al: scribbler});
																				},
																				A2($elm$json$Json$Decode$field, 'painter', $elm$json$Json$Decode$bool));
																		},
																		A2($elm$json$Json$Decode$field, 'scribbler', $elm$json$Json$Decode$bool))));
														},
														A2(
															$elm$json$Json$Decode$field,
															'ranges',
															$elm$json$Json$Decode$list($elm$json$Json$Decode$int)));
												},
												A2($elm$json$Json$Decode$field, 'profile', $elm$json$Json$Decode$string));
										},
										A2($elm$json$Json$Decode$field, 'browsing', $elm$json$Json$Decode$bool));
								},
								A2($elm$json$Json$Decode$field, 'cooldown', $elm$json$Json$Decode$float));
						},
						A2($elm$json$Json$Decode$field, 'instrument', $elm$json$Json$Decode$string));
				},
				A2($elm$json$Json$Decode$field, 'pingEnabled', $elm$json$Json$Decode$bool));
		},
		A2($elm$json$Json$Decode$field, 'transmitEnabled', $elm$json$Json$Decode$bool)));
var $author$project$SonarTools$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2(
				{
					co: 'ACTIVE PING',
					hm: 0,
					ax: false,
					cH: {aN: 'survey', aO: false, al: false, b6: false, a9: false},
					aG: _List_Nil,
					ad: false,
					a0: false
				},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$SonarTools$view,
		kC: $author$project$SonarTools$update,
		lf: function (_v1) {
			return $author$project$SonarTools$sonarToolsReading($author$project$SonarTools$Read);
		}
	});
var $author$project$ReconPanel$Read = function (a) {
	return {$: 0, a: a};
};
var $author$project$ReconPanel$Give = function (a) {
	return {$: 1, a: a};
};
var $author$project$ReconPanel$view = function (r) {
	return A2(
		$elm$html$Html$section,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$id('recon-panel'),
				$elm$html$Html$Attributes$class('recon-panel'),
				$elm$html$Html$Attributes$classList(
				_List_fromArray(
					[
						_Utils_Tuple2('hidden', !r.ax),
						_Utils_Tuple2('loading', r.cX)
					])),
				A2($elm$html$Html$Attributes$attribute, 'data-phase', r.E)
			]),
		_List_fromArray(
			[
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('section-heading')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('CLASSIFIED ORBITAL RECON')
					])),
				A2(
				$elm$html$Html$b,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('recon-title')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text(r.eb)
					])),
				A2(
				$elm$html$Html$p,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('recon-detail')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text(r.aB)
					])),
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('recon-meter'),
						A2($elm$html$Html$Attributes$attribute, 'role', 'progressbar'),
						A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Reconnaissance stage progress'),
						A2($elm$html$Html$Attributes$attribute, 'aria-valuemin', '0'),
						A2($elm$html$Html$Attributes$attribute, 'aria-valuemax', '100'),
						A2(
						$elm$html$Html$Attributes$attribute,
						'aria-valuenow',
						$elm$core$String$fromInt(
							$elm$core$Basics$round(r.ah)))
					]),
				_List_fromArray(
					[
						A2(
						$elm$html$Html$i,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('recon-progress'),
								A2(
								$elm$html$Html$Attributes$style,
								'width',
								$elm$core$String$fromFloat(r.ah) + '%')
							]),
						_List_Nil)
					])),
				A2(
				$elm$html$Html$span,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('recon-link')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text(r.bf)
					])),
				A2(
				$elm$html$Html$button,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('request-recon'),
						A2($elm$html$Html$Attributes$attribute, 'data-command', 'true'),
						$elm$html$Html$Attributes$disabled(!r.a8),
						$elm$html$Html$Events$onClick(
						$author$project$ReconPanel$Give('request'))
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('REQUEST 10 KM RECON')
					])),
				A2(
				$elm$html$Html$button,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('show-recon-chart'),
						$elm$html$Html$Attributes$classList(
						_List_fromArray(
							[
								_Utils_Tuple2('hidden', !r.ax)
							])),
						$elm$html$Html$Events$onClick(
						$author$project$ReconPanel$Give('chart'))
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('CHART / AREA')
					]))
			]));
};
var $author$project$ReconPanel$describe = function (r) {
	var status = r.et;
	var cooldown = ((status.gB > 0) && A2(
		$elm$core$List$member,
		status.E,
		_List_fromArray(
			['complete', 'idle']))) ? (' Next task in ' + ($elm$core$String$fromInt(
		$elm$core$Basics$ceiling(status.gB)) + ' s.')) : '';
	var progress = status.ah * 100;
	var area = r.hX ? ' Tap the chart to place the square.' : ((!r.iW) ? ' Select a search square first.' : '');
	return {
		bf: _Utils_ap(
			status.iG,
			(status.E === 'idle') ? '' : (' · ' + ($elm$core$String$fromInt(
				$elm$core$Basics$round(progress)) + '%'))),
		E: status.E,
		ax: r.iO,
		eb: $elm$core$String$toUpper(status.eb),
		aB: _Utils_ap(
			status.aB,
			_Utils_ap(area, cooldown)),
		cX: !A2(
			$elm$core$List$member,
			status.E,
			_List_fromArray(
				['idle', 'complete', 'failed'])),
		ah: progress,
		a8: r.a8
	};
};
var $author$project$ReconPanel$reconOrder = _Platform_outgoingPort('reconOrder', $elm$json$Json$Encode$string);
var $author$project$ReconPanel$update = F2(
	function (msg, model) {
		if (!msg.$) {
			var r = msg.a;
			return _Utils_Tuple2(
				$author$project$ReconPanel$describe(r),
				$elm$core$Platform$Cmd$none);
		} else {
			var kind = msg.a;
			return _Utils_Tuple2(
				model,
				$author$project$ReconPanel$reconOrder(kind));
		}
	});
var $author$project$ReconPanel$reconReading = _Platform_incomingPort(
	'reconReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (requestEnabled) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (areaChosen) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (satellite) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (placing) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (status) {
											return $elm$json$Json$Decode$succeed(
												{et: status, hX: placing, iO: satellite, iW: areaChosen, a8: requestEnabled});
										},
										A2(
											$elm$json$Json$Decode$field,
											'status',
											A2(
												$elm$json$Json$Decode$andThen,
												function (cooldownRemaining) {
													return A2(
														$elm$json$Json$Decode$andThen,
														function (linkLabel) {
															return A2(
																$elm$json$Json$Decode$andThen,
																function (progress) {
																	return A2(
																		$elm$json$Json$Decode$andThen,
																		function (detail) {
																			return A2(
																				$elm$json$Json$Decode$andThen,
																				function (title) {
																					return A2(
																						$elm$json$Json$Decode$andThen,
																						function (phase) {
																							return $elm$json$Json$Decode$succeed(
																								{E: phase, eb: title, aB: detail, ah: progress, iG: linkLabel, gB: cooldownRemaining});
																						},
																						A2($elm$json$Json$Decode$field, 'phase', $elm$json$Json$Decode$string));
																				},
																				A2($elm$json$Json$Decode$field, 'title', $elm$json$Json$Decode$string));
																		},
																		A2($elm$json$Json$Decode$field, 'detail', $elm$json$Json$Decode$string));
																},
																A2($elm$json$Json$Decode$field, 'progress', $elm$json$Json$Decode$float));
														},
														A2($elm$json$Json$Decode$field, 'linkLabel', $elm$json$Json$Decode$string));
												},
												A2($elm$json$Json$Decode$field, 'cooldownRemaining', $elm$json$Json$Decode$float))));
								},
								A2($elm$json$Json$Decode$field, 'placing', $elm$json$Json$Decode$bool));
						},
						A2($elm$json$Json$Decode$field, 'satellite', $elm$json$Json$Decode$bool));
				},
				A2($elm$json$Json$Decode$field, 'areaChosen', $elm$json$Json$Decode$bool));
		},
		A2($elm$json$Json$Decode$field, 'requestEnabled', $elm$json$Json$Decode$bool)));
var $author$project$ReconPanel$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2(
				{bf: '', E: 'idle', ax: true, eb: 'PLACE A SEARCH AREA', aB: '', cX: false, ah: 0, a8: false},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$ReconPanel$view,
		kC: $author$project$ReconPanel$update,
		lf: function (_v1) {
			return $author$project$ReconPanel$reconReading($author$project$ReconPanel$Read);
		}
	});
var $author$project$PingButton$Read = function (a) {
	return {$: 0, a: a};
};
var $author$project$PingButton$Ping = {$: 1};
var $author$project$PingButton$describe = function (r) {
	return (r.c6 > 0) ? {
		ar: '',
		cl: 'RECHARGING ' + ($elm$core$String$fromInt(
			$elm$core$Basics$ceiling(r.c6)) + 's'),
		cU: r.cU
	} : {ar: r.ar, cl: 'ACTIVE PING ', cU: r.cU};
};
var $author$project$PingButton$view = function (model) {
	var r = $author$project$PingButton$describe(model);
	return A2(
		$elm$html$Html$button,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$type_('button'),
				$elm$html$Html$Attributes$id('ping'),
				A2($elm$html$Html$Attributes$attribute, 'data-command', 'true'),
				$elm$html$Html$Attributes$disabled(!r.cU),
				$elm$html$Html$Events$onClick($author$project$PingButton$Ping)
			]),
		A2(
			$elm$core$List$cons,
			$elm$html$Html$text(r.cl),
			(r.ar === '') ? _List_Nil : _List_fromArray(
				[
					A2(
					$elm$html$Html$kbd,
					_List_Nil,
					_List_fromArray(
						[
							$elm$html$Html$text(r.ar)
						]))
				])));
};
var $author$project$PingButton$pingOrder = _Platform_outgoingPort(
	'pingOrder',
	function ($) {
		return $elm$json$Json$Encode$null;
	});
var $author$project$PingButton$update = F2(
	function (msg, model) {
		if (!msg.$) {
			var r = msg.a;
			return _Utils_Tuple2(r, $elm$core$Platform$Cmd$none);
		} else {
			return _Utils_Tuple2(
				model,
				$author$project$PingButton$pingOrder(0));
		}
	});
var $author$project$PingButton$pingReading = _Platform_incomingPort(
	'pingReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (cooldown) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (enabled) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (key) {
							return $elm$json$Json$Decode$succeed(
								{ar: key, cU: enabled, c6: cooldown});
						},
						A2($elm$json$Json$Decode$field, 'key', $elm$json$Json$Decode$string));
				},
				A2($elm$json$Json$Decode$field, 'enabled', $elm$json$Json$Decode$bool));
		},
		A2($elm$json$Json$Decode$field, 'cooldown', $elm$json$Json$Decode$float)));
var $author$project$PingButton$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2(
				{ar: 'G', cU: false, c6: 0},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$PingButton$view,
		kC: $author$project$PingButton$update,
		lf: function (_v1) {
			return $author$project$PingButton$pingReading($author$project$PingButton$Read);
		}
	});
var $author$project$OrderSheet$Read = function (a) {
	return {$: 0, a: a};
};
var $author$project$OrderSheet$Close = {$: 6};
var $author$project$OrderSheet$Slide = function (a) {
	return {$: 4, a: a};
};
var $author$project$OrderSheet$Typed = function (a) {
	return {$: 3, a: a};
};
var $author$project$OrderSheet$Blurred = {$: 2};
var $author$project$OrderSheet$Focused = {$: 1};
var $author$project$OrderSheet$Dragging = function (a) {
	return {$: 5, a: a};
};
var $author$project$OrderSheet$requestedText = function (model) {
	return $elm$core$String$fromFloat(
		A2($elm$core$Maybe$withDefault, model.O.dj, model.bH));
};
var $author$project$OrderSheet$view = function (model) {
	var r = model.O;
	var limits = _List_fromArray(
		[
			$elm$html$Html$Attributes$min(
			$elm$core$String$fromFloat(r.j3)),
			$elm$html$Html$Attributes$max(
			$elm$core$String$fromFloat(r.j2)),
			$elm$html$Html$Attributes$step(
			$elm$core$String$fromFloat(r.ka)),
			$elm$html$Html$Attributes$disabled(!r.cU)
		]);
	return A2(
		$elm$html$Html$div,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$id('order-sheet'),
				$elm$html$Html$Attributes$class('order-sheet'),
				$elm$html$Html$Attributes$classList(
				_List_fromArray(
					[
						_Utils_Tuple2('hidden', !r.au)
					]))
			]),
		_List_fromArray(
			[
				A2(
				$elm$html$Html$div,
				_List_Nil,
				_List_fromArray(
					[
						A2(
						$elm$html$Html$b,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('order-title')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text(r.eb)
							])),
						A2(
						$elm$html$Html$button,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('close-order'),
								A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Close exact helm order'),
								$elm$html$Html$Events$onClick($author$project$OrderSheet$Close)
							]),
						_List_fromArray(
							[
								$elm$html$Html$text('CLOSE')
							]))
					])),
				A2(
				$elm$html$Html$label,
				_List_Nil,
				_List_fromArray(
					[
						$elm$html$Html$text('REQUESTED '),
						A2(
						$elm$html$Html$input,
						_Utils_ap(
							_List_fromArray(
								[
									$elm$html$Html$Attributes$id('order-number'),
									$elm$html$Html$Attributes$type_('number'),
									A2($elm$html$Html$Attributes$attribute, 'inputmode', 'decimal'),
									A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Exact requested helm value'),
									$elm$html$Html$Attributes$value(
									A2(
										$elm$core$Maybe$withDefault,
										$author$project$OrderSheet$requestedText(model),
										model.M)),
									$elm$html$Html$Events$onFocus($author$project$OrderSheet$Focused),
									$elm$html$Html$Events$onBlur($author$project$OrderSheet$Blurred),
									$elm$html$Html$Events$onInput($author$project$OrderSheet$Typed)
								]),
							limits),
						_List_Nil)
					])),
				A2(
				$elm$html$Html$input,
				_Utils_ap(
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('order-slider'),
							$elm$html$Html$Attributes$type_('range'),
							A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Requested helm value slider'),
							$elm$html$Html$Attributes$value(
							$author$project$OrderSheet$requestedText(model)),
							A2(
							$elm$html$Html$Events$on,
							'input',
							A2(
								$elm$json$Json$Decode$map,
								$author$project$OrderSheet$Slide,
								A2(
									$elm$json$Json$Decode$at,
									_List_fromArray(
										['target', 'valueAsNumber']),
									$elm$json$Json$Decode$float))),
							A2(
							$elm$html$Html$Events$on,
							'pointerdown',
							$elm$json$Json$Decode$succeed(
								$author$project$OrderSheet$Dragging(true))),
							A2(
							$elm$html$Html$Events$on,
							'keydown',
							$elm$json$Json$Decode$succeed(
								$author$project$OrderSheet$Dragging(false)))
						]),
					limits),
				_List_Nil),
				A2(
				$elm$html$Html$span,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('order-actual')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text(r.kr)
					])),
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('speed-sheet-presets'),
						$elm$html$Html$Attributes$hidden(!r.hY)
					]),
				_List_Nil)
			]));
};
var $author$project$OrderSheet$closed = F2(
	function (enabled, handled) {
		return {j2: 0, j3: 0, t: '', au: false, ka: 1, eb: 'HELM ORDER', kr: '', cU: enabled, hO: handled, hY: false, dj: 0};
	});
var $author$project$Sim$Equipment$conditionFraction = function (condition) {
	return A2(
		$elm$core$Maybe$withDefault,
		0,
		A2($author$project$Sim$Finite$ratio, condition, 100));
};
var $author$project$Sim$PowerPlant$throttleOrder = function (percent) {
	return $author$project$Sim$Equipment$conditionFraction(
		percent * $author$project$Sim$PowerPlant$fullTravel(percent));
};
var $author$project$Sim$PowerPlant$throttleDetent = function (speed) {
	return ($author$project$Sim$Math$abs(speed) <= 0.5) ? 0 : speed;
};
var $author$project$OrderSheet$orderSheetOrder = _Platform_outgoingPort(
	'orderSheetOrder',
	function ($) {
		return $elm$json$Json$Encode$object(
			_List_fromArray(
				[
					_Utils_Tuple2(
					'seq',
					$elm$json$Json$Encode$int($.p)),
					_Utils_Tuple2(
					'axis',
					$elm$json$Json$Encode$string($.t)),
					_Utils_Tuple2(
					'kind',
					$elm$json$Json$Encode$string($.dL)),
					_Utils_Tuple2(
					'drone',
					$elm$json$Json$Encode$bool($.ke)),
					_Utils_Tuple2(
					'value',
					$elm$json$Json$Encode$float($.aA))
				]));
	});
var $author$project$OrderSheet$set = F3(
	function (snap, amount, model) {
		var axis = model.O.t;
		var order = function () {
			if (axis === 'speed') {
				var speed = model.ke ? amount : $author$project$Sim$PowerPlant$throttleOrder(amount);
				return snap ? $author$project$Sim$PowerPlant$throttleDetent(speed) : speed;
			} else {
				return amount;
			}
		}();
		return _Utils_Tuple2(
			_Utils_update(
				model,
				{
					p: model.p + 1,
					bH: $elm$core$Maybe$Just(amount)
				}),
			$author$project$OrderSheet$orderSheetOrder(
				{p: model.p + 1, t: axis, dL: 'set', ke: model.ke, aA: order}));
	});
var $author$project$HelmReadout$Depth = 1;
var $author$project$HelmReadout$Speed = 2;
var $author$project$HelmReadout$Heading = 0;
var $author$project$HelmReadout$axis = function (name) {
	switch (name) {
		case 'heading':
			return $elm$core$Maybe$Just(0);
		case 'depth':
			return $elm$core$Maybe$Just(1);
		case 'speed':
			return $elm$core$Maybe$Just(2);
		default:
			return $elm$core$Maybe$Nothing;
	}
};
var $elm$core$Tuple$pair = F2(
	function (a, b) {
		return _Utils_Tuple2(a, b);
	});
var $author$project$HelmReadout$Limits = F3(
	function (min, max, step) {
		return {j2: max, j3: min, ka: step};
	});
var $author$project$HelmReadout$limits = F2(
	function (which, drone) {
		switch (which) {
			case 0:
				return A3($author$project$HelmReadout$Limits, 0, 359.9, 0.1);
			case 1:
				return A3($author$project$HelmReadout$Limits, 0, 280, 1);
			default:
				return drone ? A3($author$project$HelmReadout$Limits, -3, 10, 0.1) : A3($author$project$HelmReadout$Limits, -4, 17, 0.1);
		}
	});
var $author$project$HelmReadout$positions = F2(
	function (which, helm) {
		switch (which) {
			case 0:
				return _Utils_Tuple2(helm.kI, helm.lg);
			case 1:
				return _Utils_Tuple2(helm.kd, helm.k8);
			default:
				return _Utils_Tuple2(helm.ko, helm.k9);
		}
	});
var $author$project$OrderSheet$describe = function (r) {
	var _v0 = A2(
		$elm$core$Maybe$andThen,
		function (name) {
			return A2(
				$elm$core$Maybe$map,
				$elm$core$Tuple$pair(name),
				$author$project$HelmReadout$axis(name));
		},
		r.t);
	if (_v0.$ === 1) {
		return A2($author$project$OrderSheet$closed, r.cU, r.hO);
	} else {
		var _v1 = _v0.a;
		var name = _v1.a;
		var which = _v1.b;
		var _v2 = A2($author$project$HelmReadout$positions, which, r.j7);
		var actual = _v2.a;
		var requested = _v2.b;
		var actualText = 'ACTUAL ' + A2($author$project$Sim$Text$toFixed, 1, actual);
		if ((which === 2) && (!r.ke)) {
			var throttle = $elm$core$Basics$round(
				$author$project$Sim$PowerPlant$throttlePercent(requested));
			return {
				j2: 100,
				j3: -100,
				t: name,
				au: true,
				ka: 1,
				eb: 'SUB THROTTLE (%)',
				kr: actualText + (' kn · THROTTLE ' + ($elm$core$String$fromInt(throttle) + '%')),
				cU: r.cU,
				hO: r.hO,
				hY: true,
				dj: throttle
			};
		} else {
			var vehicle = r.ke ? 'ROV ' : 'SUB ';
			var range = A2($author$project$HelmReadout$limits, which, r.ke);
			return {
				j2: range.j2,
				j3: range.j3,
				t: name,
				au: true,
				ka: range.ka,
				eb: vehicle + ($elm$core$String$toUpper(name) + ' ORDER'),
				kr: actualText + (' · REQUESTED ' + A2($author$project$Sim$Text$toFixed, 1, requested)),
				cU: r.cU,
				hO: r.hO,
				hY: which === 2,
				dj: requested
			};
		}
	}
};
var $author$project$OrderSheet$update = F2(
	function (msg, model) {
		switch (msg.$) {
			case 0:
				var raw = msg.a;
				var r = $author$project$OrderSheet$describe(raw);
				var sameOrder = r.au && (_Utils_eq(r.t, model.O.t) && _Utils_eq(raw.ke, model.ke));
				return _Utils_Tuple2(
					_Utils_update(
						model,
						{
							ke: raw.ke,
							M: sameOrder ? model.M : $elm$core$Maybe$Nothing,
							bH: ((!sameOrder) || (_Utils_cmp(r.hO, model.p) > -1)) ? $elm$core$Maybe$Nothing : model.bH,
							O: r
						}),
					$elm$core$Platform$Cmd$none);
			case 1:
				return _Utils_Tuple2(
					_Utils_update(
						model,
						{
							M: $elm$core$Maybe$Just(
								$author$project$OrderSheet$requestedText(model))
						}),
					$elm$core$Platform$Cmd$none);
			case 2:
				return _Utils_Tuple2(
					_Utils_update(
						model,
						{M: $elm$core$Maybe$Nothing}),
					$elm$core$Platform$Cmd$none);
			case 3:
				var typed = msg.a;
				var typing = _Utils_update(
					model,
					{
						M: $elm$core$Maybe$Just(typed)
					});
				var _v1 = $elm$core$String$toFloat(typed);
				if (!_v1.$) {
					var amount = _v1.a;
					return A3($author$project$OrderSheet$set, false, amount, typing);
				} else {
					return _Utils_Tuple2(typing, $elm$core$Platform$Cmd$none);
				}
			case 4:
				var amount = msg.a;
				return A3($author$project$OrderSheet$set, model.cC, amount, model);
			case 5:
				var pointer = msg.a;
				return _Utils_Tuple2(
					_Utils_update(
						model,
						{cC: pointer}),
					$elm$core$Platform$Cmd$none);
			default:
				return _Utils_Tuple2(
					model,
					$author$project$OrderSheet$orderSheetOrder(
						{p: model.p, t: model.O.t, dL: 'close', ke: model.ke, aA: 0}));
		}
	});
var $author$project$OrderSheet$orderSheetReading = _Platform_incomingPort(
	'orderSheetReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (handled) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (enabled) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (drone) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (helm) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (axis) {
											return $elm$json$Json$Decode$succeed(
												{t: axis, j7: helm, ke: drone, cU: enabled, hO: handled});
										},
										A2(
											$elm$json$Json$Decode$field,
											'axis',
											$elm$json$Json$Decode$oneOf(
												_List_fromArray(
													[
														$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
														A2($elm$json$Json$Decode$map, $elm$core$Maybe$Just, $elm$json$Json$Decode$string)
													]))));
								},
								A2(
									$elm$json$Json$Decode$field,
									'helm',
									A2(
										$elm$json$Json$Decode$andThen,
										function (targetHeading) {
											return A2(
												$elm$json$Json$Decode$andThen,
												function (targetSpeed) {
													return A2(
														$elm$json$Json$Decode$andThen,
														function (targetDepth) {
															return A2(
																$elm$json$Json$Decode$andThen,
																function (heading) {
																	return A2(
																		$elm$json$Json$Decode$andThen,
																		function (speed) {
																			return A2(
																				$elm$json$Json$Decode$andThen,
																				function (depth) {
																					return $elm$json$Json$Decode$succeed(
																						{kd: depth, ko: speed, kI: heading, k8: targetDepth, k9: targetSpeed, lg: targetHeading});
																				},
																				A2($elm$json$Json$Decode$field, 'depth', $elm$json$Json$Decode$float));
																		},
																		A2($elm$json$Json$Decode$field, 'speed', $elm$json$Json$Decode$float));
																},
																A2($elm$json$Json$Decode$field, 'heading', $elm$json$Json$Decode$float));
														},
														A2($elm$json$Json$Decode$field, 'targetDepth', $elm$json$Json$Decode$float));
												},
												A2($elm$json$Json$Decode$field, 'targetSpeed', $elm$json$Json$Decode$float));
										},
										A2($elm$json$Json$Decode$field, 'targetHeading', $elm$json$Json$Decode$float))));
						},
						A2($elm$json$Json$Decode$field, 'drone', $elm$json$Json$Decode$bool));
				},
				A2($elm$json$Json$Decode$field, 'enabled', $elm$json$Json$Decode$bool));
		},
		A2($elm$json$Json$Decode$field, 'handled', $elm$json$Json$Decode$int)));
var $author$project$OrderSheet$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2(
				{
					p: 0,
					ke: false,
					cC: true,
					M: $elm$core$Maybe$Nothing,
					bH: $elm$core$Maybe$Nothing,
					O: A2($author$project$OrderSheet$closed, false, 0)
				},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$OrderSheet$view,
		kC: $author$project$OrderSheet$update,
		lf: function (_v1) {
			return $author$project$OrderSheet$orderSheetReading($author$project$OrderSheet$Read);
		}
	});
var $author$project$OrbitTools$Read = function (a) {
	return {$: 0, a: a};
};
var $author$project$OrbitTools$Give = F2(
	function (a, b) {
		return {$: 1, a: a, b: b};
	});
var $author$project$OrbitTools$followButton = function (f) {
	return A2(
		$elm$html$Html$button,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$type_('button'),
				A2(
				$elm$html$Html$Attributes$attribute,
				'data-follow',
				$elm$core$String$fromInt(f.v)),
				A2(
				$elm$html$Html$Attributes$attribute,
				'aria-pressed',
				f.cY ? 'true' : 'false'),
				$elm$html$Html$Events$onClick(
				A2($author$project$OrbitTools$Give, 'follow', f.v))
			]),
		_List_fromArray(
			[
				$elm$html$Html$text(f.hg + ' '),
				A2(
				$elm$html$Html$kbd,
				_List_Nil,
				_List_fromArray(
					[
						$elm$html$Html$text(
						$elm$core$String$fromInt(f.v))
					]))
			]));
};
var $author$project$OrbitTools$view = function (_v0) {
	var reading = _v0.O;
	var group = _v0.d1;
	if (group.$ === 1) {
		var name = group.a;
		return A2(
			$elm$html$Html$div,
			_List_fromArray(
				[
					$elm$html$Html$Attributes$class('orbit-tools-error')
				]),
			_List_fromArray(
				[
					$elm$html$Html$text('No orbit group is named ' + name)
				]));
	} else {
		if (!group.a) {
			return A2(
				$elm$html$Html$button,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('open-orbit'),
						$elm$html$Html$Attributes$classList(
						_List_fromArray(
							[
								_Utils_Tuple2('hidden', !reading.dc)
							])),
						$elm$html$Html$Attributes$title(reading.dh),
						$elm$html$Html$Events$onClick(
						A2($author$project$OrbitTools$Give, 'toggle', 0))
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('ORBIT')
					]));
		} else {
			return A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('orbit-tools'),
						$elm$html$Html$Attributes$hidden(!reading.ax)
					]),
				_List_fromArray(
					[
						A2(
						$elm$html$Html$span,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('orbit-transmission'),
								A2($elm$html$Html$Attributes$attribute, 'role', 'status'),
								$elm$html$Html$Attributes$hidden(reading.an === '')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text(reading.an)
							])),
						A2(
						$elm$html$Html$span,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('torpedo-cam'),
								$elm$html$Html$Attributes$class('torpedo-cam'),
								A2($elm$html$Html$Attributes$attribute, 'role', 'group'),
								A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Camera follows'),
								$elm$html$Html$Attributes$hidden(!reading.ds)
							]),
						A2($elm$core$List$map, $author$project$OrbitTools$followButton, reading.cW)),
						A2(
						$elm$html$Html$button,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('orbit-exit'),
								$elm$html$Html$Events$onClick(
								A2($author$project$OrbitTools$Give, 'toggle', 0))
							]),
						_List_fromArray(
							[
								$elm$html$Html$text('Exit view')
							])),
						A2(
						$elm$html$Html$button,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('orbit-pause'),
								$elm$html$Html$Events$onClick(
								A2($author$project$OrbitTools$Give, 'pause', 0))
							]),
						_List_fromArray(
							[
								$elm$html$Html$text(
								reading.aF ? 'Resume' : 'Pause')
							])),
						A2(
						$elm$html$Html$button,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('orbit-out'),
								A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Zoom out'),
								$elm$html$Html$Events$onClick(
								A2($author$project$OrbitTools$Give, 'zoomOut', 0))
							]),
						_List_fromArray(
							[
								$elm$html$Html$text('−')
							])),
						A2(
						$elm$html$Html$button,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('orbit-in'),
								A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Zoom in'),
								$elm$html$Html$Events$onClick(
								A2($author$project$OrbitTools$Give, 'zoomIn', 0))
							]),
						_List_fromArray(
							[
								$elm$html$Html$text('+')
							]))
					]));
		}
	}
};
var $elm$core$List$drop = F2(
	function (n, list) {
		drop:
		while (true) {
			if (n <= 0) {
				return list;
			} else {
				if (!list.b) {
					return list;
				} else {
					var x = list.a;
					var xs = list.b;
					var $temp$n = n - 1,
						$temp$list = xs;
					n = $temp$n;
					list = $temp$list;
					continue drop;
				}
			}
		}
	});
var $author$project$TorpedoCamera$Torpedo = function (a) {
	return {$: 2, a: a};
};
var $author$project$TorpedoCamera$Submarine = {$: 1};
var $author$project$TorpedoCamera$Unchanged = {$: 0};
var $elm$core$List$sortBy = _List_sortBy;
var $author$project$TorpedoCamera$playerShots = A2(
	$elm$core$Basics$composeR,
	$elm$core$List$filter(
		function (shot) {
			return shot.kj === 'player';
		}),
	$elm$core$List$sortBy(
		function ($) {
			return $.dE;
		}));
var $author$project$TorpedoCamera$choose = F2(
	function (digit, shots) {
		return (!digit) ? $author$project$TorpedoCamera$Submarine : ((digit < 0) ? $author$project$TorpedoCamera$Unchanged : A2(
			$elm$core$Maybe$withDefault,
			$author$project$TorpedoCamera$Unchanged,
			A2(
				$elm$core$Maybe$map,
				A2(
					$elm$core$Basics$composeR,
					function ($) {
						return $.dE;
					},
					$author$project$TorpedoCamera$Torpedo),
				$elm$core$List$head(
					A2(
						$elm$core$List$drop,
						digit - 1,
						$author$project$TorpedoCamera$playerShots(shots))))));
	});
var $elm$core$List$takeReverse = F3(
	function (n, list, kept) {
		takeReverse:
		while (true) {
			if (n <= 0) {
				return kept;
			} else {
				if (!list.b) {
					return kept;
				} else {
					var x = list.a;
					var xs = list.b;
					var $temp$n = n - 1,
						$temp$list = xs,
						$temp$kept = A2($elm$core$List$cons, x, kept);
					n = $temp$n;
					list = $temp$list;
					kept = $temp$kept;
					continue takeReverse;
				}
			}
		}
	});
var $elm$core$List$takeTailRec = F2(
	function (n, list) {
		return $elm$core$List$reverse(
			A3($elm$core$List$takeReverse, n, list, _List_Nil));
	});
var $elm$core$List$takeFast = F3(
	function (ctr, n, list) {
		if (n <= 0) {
			return _List_Nil;
		} else {
			var _v0 = _Utils_Tuple2(n, list);
			_v0$1:
			while (true) {
				_v0$5:
				while (true) {
					if (!_v0.b.b) {
						return list;
					} else {
						if (_v0.b.b.b) {
							switch (_v0.a) {
								case 1:
									break _v0$1;
								case 2:
									var _v2 = _v0.b;
									var x = _v2.a;
									var _v3 = _v2.b;
									var y = _v3.a;
									return _List_fromArray(
										[x, y]);
								case 3:
									if (_v0.b.b.b.b) {
										var _v4 = _v0.b;
										var x = _v4.a;
										var _v5 = _v4.b;
										var y = _v5.a;
										var _v6 = _v5.b;
										var z = _v6.a;
										return _List_fromArray(
											[x, y, z]);
									} else {
										break _v0$5;
									}
								default:
									if (_v0.b.b.b.b && _v0.b.b.b.b.b) {
										var _v7 = _v0.b;
										var x = _v7.a;
										var _v8 = _v7.b;
										var y = _v8.a;
										var _v9 = _v8.b;
										var z = _v9.a;
										var _v10 = _v9.b;
										var w = _v10.a;
										var tl = _v10.b;
										return (ctr > 1000) ? A2(
											$elm$core$List$cons,
											x,
											A2(
												$elm$core$List$cons,
												y,
												A2(
													$elm$core$List$cons,
													z,
													A2(
														$elm$core$List$cons,
														w,
														A2($elm$core$List$takeTailRec, n - 4, tl))))) : A2(
											$elm$core$List$cons,
											x,
											A2(
												$elm$core$List$cons,
												y,
												A2(
													$elm$core$List$cons,
													z,
													A2(
														$elm$core$List$cons,
														w,
														A3($elm$core$List$takeFast, ctr + 1, n - 4, tl)))));
									} else {
										break _v0$5;
									}
							}
						} else {
							if (_v0.a === 1) {
								break _v0$1;
							} else {
								break _v0$5;
							}
						}
					}
				}
				return list;
			}
			var _v1 = _v0.b;
			var x = _v1.a;
			return _List_fromArray(
				[x]);
		}
	});
var $elm$core$List$take = F2(
	function (n, list) {
		return A3($elm$core$List$takeFast, 0, n, list);
	});
var $author$project$TorpedoCamera$enabled = F2(
	function (orbit, torpedoCam) {
		return orbit && torpedoCam;
	});
var $author$project$OrbitTools$describe = function (r) {
	var buttonForShot = F2(
		function (index, shot) {
			return {
				v: index + 1,
				hg: 'T' + $elm$core$String$fromInt(index + 1),
				cY: _Utils_eq(
					r.cG,
					$elm$core$Maybe$Just(shot.dE))
			};
		});
	var shots = (r.ey && A2($author$project$TorpedoCamera$enabled, r.fY, r.jX)) ? $author$project$TorpedoCamera$playerShots(r.cy) : _List_Nil;
	return {
		ax: r.ey,
		aF: r.aF,
		cW: A2(
			$elm$core$List$cons,
			{
				v: 0,
				hg: 'SUB',
				cY: _Utils_eq(r.cG, $elm$core$Maybe$Nothing)
			},
			A2(
				$elm$core$List$indexedMap,
				buttonForShot,
				A2($elm$core$List$take, 9, shots))),
		dc: r.fY && r.jM,
		dh: 'Toggle external camera [' + (r.iR + ']'),
		ds: (!$elm$core$List$isEmpty(shots)) || (!_Utils_eq(r.cG, $elm$core$Maybe$Nothing)),
		an: r.an
	};
};
var $author$project$OrbitTools$orbitOrder = _Platform_outgoingPort(
	'orbitOrder',
	function ($) {
		return $elm$json$Json$Encode$object(
			_List_fromArray(
				[
					_Utils_Tuple2(
					'kind',
					$elm$json$Json$Encode$string($.dL)),
					_Utils_Tuple2(
					'digit',
					$elm$json$Json$Encode$int($.v))
				]));
	});
var $author$project$OrbitTools$orbitFollowChosen = _Platform_outgoingPort(
	'orbitFollowChosen',
	function ($) {
		return $elm$json$Json$Encode$object(
			_List_fromArray(
				[
					_Utils_Tuple2(
					'id',
					$elm$json$Json$Encode$int($.dE)),
					_Utils_Tuple2(
					'change',
					$elm$json$Json$Encode$bool($.cA)),
					_Utils_Tuple2(
					'target',
					function ($) {
						return A3($elm$core$Maybe$destruct, $elm$json$Json$Encode$null, $elm$json$Json$Encode$int, $);
					}($.kB))
				]));
	});
var $author$project$OrbitTools$update = F2(
	function (msg, model) {
		switch (msg.$) {
			case 0:
				var r = msg.a;
				return _Utils_Tuple2(
					_Utils_update(
						model,
						{
							O: $author$project$OrbitTools$describe(r)
						}),
					$elm$core$Platform$Cmd$none);
			case 1:
				var kind = msg.a;
				var digit = msg.b;
				return _Utils_Tuple2(
					model,
					$author$project$OrbitTools$orbitOrder(
						{dL: kind, v: digit}));
			default:
				var request = msg.a;
				var _v1 = A2($author$project$TorpedoCamera$choose, request.v, request.cy);
				switch (_v1.$) {
					case 0:
						return _Utils_Tuple2(
							model,
							$author$project$OrbitTools$orbitFollowChosen(
								{dE: request.dE, cA: false, kB: $elm$core$Maybe$Nothing}));
					case 1:
						return _Utils_Tuple2(
							model,
							$author$project$OrbitTools$orbitFollowChosen(
								{dE: request.dE, cA: true, kB: $elm$core$Maybe$Nothing}));
					default:
						var target = _v1.a;
						return _Utils_Tuple2(
							model,
							$author$project$OrbitTools$orbitFollowChosen(
								{
									dE: request.dE,
									cA: true,
									kB: $elm$core$Maybe$Just(target)
								}));
				}
		}
	});
var $author$project$OrbitTools$Open = 0;
var $author$project$OrbitTools$Tools = 1;
var $author$project$OrbitTools$groupNamed = function (name) {
	switch (name) {
		case 'open':
			return $elm$core$Result$Ok(0);
		case 'tools':
			return $elm$core$Result$Ok(1);
		default:
			return $elm$core$Result$Err(name);
	}
};
var $author$project$OrbitTools$ChooseFollow = function (a) {
	return {$: 2, a: a};
};
var $author$project$OrbitTools$orbitReading = _Platform_incomingPort(
	'orbitReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (torpedoCamAllowed) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (sceneAvailable) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (transmission) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (orbitAllowed) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (toggleKey) {
											return A2(
												$elm$json$Json$Decode$andThen,
												function (inOrbit) {
													return A2(
														$elm$json$Json$Decode$andThen,
														function (paused) {
															return A2(
																$elm$json$Json$Decode$andThen,
																function (follow) {
																	return A2(
																		$elm$json$Json$Decode$andThen,
																		function (shots) {
																			return $elm$json$Json$Decode$succeed(
																				{cy: shots, cG: follow, aF: paused, ey: inOrbit, iR: toggleKey, fY: orbitAllowed, an: transmission, jM: sceneAvailable, jX: torpedoCamAllowed});
																		},
																		A2(
																			$elm$json$Json$Decode$field,
																			'shots',
																			$elm$json$Json$Decode$list(
																				A2(
																					$elm$json$Json$Decode$andThen,
																					function (owner) {
																						return A2(
																							$elm$json$Json$Decode$andThen,
																							function (id) {
																								return $elm$json$Json$Decode$succeed(
																									{dE: id, kj: owner});
																							},
																							A2($elm$json$Json$Decode$field, 'id', $elm$json$Json$Decode$int));
																					},
																					A2($elm$json$Json$Decode$field, 'owner', $elm$json$Json$Decode$string)))));
																},
																A2(
																	$elm$json$Json$Decode$field,
																	'follow',
																	$elm$json$Json$Decode$oneOf(
																		_List_fromArray(
																			[
																				$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
																				A2($elm$json$Json$Decode$map, $elm$core$Maybe$Just, $elm$json$Json$Decode$int)
																			]))));
														},
														A2($elm$json$Json$Decode$field, 'paused', $elm$json$Json$Decode$bool));
												},
												A2($elm$json$Json$Decode$field, 'inOrbit', $elm$json$Json$Decode$bool));
										},
										A2($elm$json$Json$Decode$field, 'toggleKey', $elm$json$Json$Decode$string));
								},
								A2($elm$json$Json$Decode$field, 'orbitAllowed', $elm$json$Json$Decode$bool));
						},
						A2($elm$json$Json$Decode$field, 'transmission', $elm$json$Json$Decode$string));
				},
				A2($elm$json$Json$Decode$field, 'sceneAvailable', $elm$json$Json$Decode$bool));
		},
		A2($elm$json$Json$Decode$field, 'torpedoCamAllowed', $elm$json$Json$Decode$bool)));
var $author$project$OrbitTools$chooseOrbitFollow = _Platform_incomingPort(
	'chooseOrbitFollow',
	A2(
		$elm$json$Json$Decode$andThen,
		function (shots) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (digit) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (id) {
							return $elm$json$Json$Decode$succeed(
								{dE: id, v: digit, cy: shots});
						},
						A2($elm$json$Json$Decode$field, 'id', $elm$json$Json$Decode$int));
				},
				A2($elm$json$Json$Decode$field, 'digit', $elm$json$Json$Decode$int));
		},
		A2(
			$elm$json$Json$Decode$field,
			'shots',
			$elm$json$Json$Decode$list(
				A2(
					$elm$json$Json$Decode$andThen,
					function (owner) {
						return A2(
							$elm$json$Json$Decode$andThen,
							function (id) {
								return $elm$json$Json$Decode$succeed(
									{dE: id, kj: owner});
							},
							A2($elm$json$Json$Decode$field, 'id', $elm$json$Json$Decode$int));
					},
					A2($elm$json$Json$Decode$field, 'owner', $elm$json$Json$Decode$string))))));
var $author$project$OrbitTools$main = $elm$browser$Browser$element(
	{
		j8: function (name) {
			return _Utils_Tuple2(
				{
					d1: $author$project$OrbitTools$groupNamed(name),
					O: {ax: false, aF: false, cW: _List_Nil, dc: false, dh: '', ds: false, an: ''}
				},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$OrbitTools$view,
		kC: $author$project$OrbitTools$update,
		lf: function (_v0) {
			return $elm$core$Platform$Sub$batch(
				_List_fromArray(
					[
						$author$project$OrbitTools$orbitReading($author$project$OrbitTools$Read),
						$author$project$OrbitTools$chooseOrbitFollow($author$project$OrbitTools$ChooseFollow)
					]));
		}
	});
var $author$project$MobileHelm$Read = function (a) {
	return {$: 0, a: a};
};
var $author$project$MobileHelm$Lever = function (a) {
	return {$: 2, a: a};
};
var $author$project$MobileHelm$RovStop = {$: 4};
var $author$project$MobileHelm$Dragging = function (a) {
	return {$: 3, a: a};
};
var $author$project$MobileHelm$OpenSheet = function (a) {
	return {$: 1, a: a};
};
var $author$project$MobileHelm$axisButton = F4(
	function (axis, caption, aria, figures) {
		return A2(
			$elm$html$Html$button,
			_List_fromArray(
				[
					$elm$html$Html$Attributes$class('mobile-order'),
					A2($elm$html$Html$Attributes$attribute, 'data-order', axis),
					A2($elm$html$Html$Attributes$attribute, 'aria-label', aria),
					$elm$html$Html$Events$onClick(
					$author$project$MobileHelm$OpenSheet(axis))
				]),
			_List_fromArray(
				[
					A2(
					$elm$html$Html$small,
					_List_Nil,
					_List_fromArray(
						[
							$elm$html$Html$text(caption)
						])),
					A2(
					$elm$html$Html$b,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('mobile-' + (axis + '-actual'))
						]),
					_List_fromArray(
						[
							$elm$html$Html$text(figures.kr)
						])),
					A2(
					$elm$html$Html$span,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('mobile-' + (axis + '-requested'))
						]),
					_List_fromArray(
						[
							$elm$html$Html$text(figures.dj)
						]))
				]));
	});
var $author$project$MobileHelm$stepButton = F4(
	function (r, key, label, aria) {
		return A2(
			$elm$html$Html$button,
			_List_fromArray(
				[
					A2($elm$html$Html$Attributes$attribute, 'data-key', key),
					A2($elm$html$Html$Attributes$attribute, 'aria-label', aria),
					$elm$html$Html$Attributes$disabled(!r.b5),
					$elm$html$Html$Attributes$classList(
					_List_fromArray(
						[
							_Utils_Tuple2(
							'held',
							r.b5 && A2($elm$core$List$member, key, r.at))
						]))
				]),
			_List_fromArray(
				[
					$elm$html$Html$text(label)
				]));
	});
var $author$project$MobileHelm$view = function (_v0) {
	var reading = _v0.O;
	var s = reading.cN;
	return A2(
		$elm$html$Html$section,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$id('mobile-fixed-helm'),
				$elm$html$Html$Attributes$class('mobile-fixed-helm'),
				A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Fixed vehicle helm')
			]),
		_List_fromArray(
			[
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('mobile-axis')
					]),
				_List_fromArray(
					[
						A4($author$project$MobileHelm$axisButton, 'heading', 'HEADING', 'Set requested heading', reading.kI),
						A2(
						$elm$html$Html$div,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$class('mobile-step-pair')
							]),
						_List_fromArray(
							[
								A4($author$project$MobileHelm$stepButton, reading, 'KeyA', 'PORT', 'Request heading to port'),
								A4($author$project$MobileHelm$stepButton, reading, 'KeyD', 'STBD', 'Request heading to starboard')
							]))
					])),
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('mobile-axis')
					]),
				_List_fromArray(
					[
						A4($author$project$MobileHelm$axisButton, 'depth', 'DEPTH', 'Set requested depth', reading.kd),
						A2(
						$elm$html$Html$div,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$class('mobile-step-pair')
							]),
						_List_fromArray(
							[
								A4($author$project$MobileHelm$stepButton, reading, 'Space', 'RISE', 'Request shallower depth'),
								A4($author$project$MobileHelm$stepButton, reading, 'KeyC', 'DIVE', 'Request deeper depth')
							]))
					])),
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('mobile-axis mobile-speed-axis')
					]),
				_List_fromArray(
					[
						A4($author$project$MobileHelm$axisButton, 'speed', 'SPEED ▾', reading.dB, reading.ko),
						A2(
						$elm$html$Html$div,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('mobile-speed-track'),
								$elm$html$Html$Attributes$class('mobile-speed-track'),
								$elm$html$Html$Attributes$title(s.eb)
							]),
						_List_fromArray(
							[
								A2(
								$elm$html$Html$span,
								_List_Nil,
								_List_fromArray(
									[
										$elm$html$Html$text('FAST')
									])),
								A2(
								$elm$html$Html$div,
								_List_fromArray(
									[
										$elm$html$Html$Attributes$class('mobile-speed-rail'),
										A2(
										$elm$html$Html$Attributes$attribute,
										'style',
										'--actual:' + ($elm$core$String$fromFloat(s.kr) + '%'))
									]),
								_List_fromArray(
									[
										A2(
										$elm$html$Html$input,
										_List_fromArray(
											[
												$elm$html$Html$Attributes$id('mobile-speed'),
												$elm$html$Html$Attributes$type_('range'),
												A2($elm$html$Html$Attributes$attribute, 'aria-label', s.hg),
												A2(
												$elm$html$Html$Attributes$attribute,
												'aria-orientation',
												s.db ? 'vertical' : 'horizontal'),
												A2($elm$html$Html$Attributes$attribute, 'aria-valuetext', s.k$),
												$elm$html$Html$Attributes$min(
												$elm$core$String$fromFloat(s.j3)),
												$elm$html$Html$Attributes$max(
												$elm$core$String$fromFloat(s.j2)),
												$elm$html$Html$Attributes$step('0.1'),
												$elm$html$Html$Attributes$value(
												$elm$core$String$fromFloat(s.aA)),
												A2(
												$elm$html$Html$Events$on,
												'input',
												A2(
													$elm$json$Json$Decode$map,
													$author$project$MobileHelm$Lever,
													A2(
														$elm$json$Json$Decode$at,
														_List_fromArray(
															['target', 'valueAsNumber']),
														$elm$json$Json$Decode$float))),
												A2(
												$elm$html$Html$Events$on,
												'pointerdown',
												$elm$json$Json$Decode$succeed(
													$author$project$MobileHelm$Dragging(true))),
												A2(
												$elm$html$Html$Events$on,
												'keydown',
												$elm$json$Json$Decode$succeed(
													$author$project$MobileHelm$Dragging(false)))
											]),
										_List_Nil),
										A2(
										$elm$html$Html$i,
										_List_fromArray(
											[
												$elm$html$Html$Attributes$class('mobile-speed-tick'),
												A2($elm$html$Html$Attributes$attribute, 'aria-hidden', 'true')
											]),
										_List_Nil)
									])),
								A2(
								$elm$html$Html$span,
								_List_Nil,
								_List_fromArray(
									[
										$elm$html$Html$text('ASTERN')
									]))
							])),
						A2(
						$elm$html$Html$button,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('rov-stop'),
								A2($elm$html$Html$Attributes$attribute, 'aria-label', 'ROV all stop'),
								$elm$html$Html$Attributes$hidden(!reading.c_),
								$elm$html$Html$Events$onClick($author$project$MobileHelm$RovStop)
							]),
						_List_fromArray(
							[
								$elm$html$Html$text('ALL STOP')
							]))
					]))
			]));
};
var $author$project$MobileHelm$none = {p: 0, t: '', dL: '', aA: 0};
var $author$project$MobileHelm$helmOrder = _Platform_outgoingPort(
	'helmOrder',
	function ($) {
		return $elm$json$Json$Encode$object(
			_List_fromArray(
				[
					_Utils_Tuple2(
					'seq',
					$elm$json$Json$Encode$int($.p)),
					_Utils_Tuple2(
					'axis',
					$elm$json$Json$Encode$string($.t)),
					_Utils_Tuple2(
					'kind',
					$elm$json$Json$Encode$string($.dL)),
					_Utils_Tuple2(
					'value',
					$elm$json$Json$Encode$float($.aA))
				]));
	});
var $author$project$MobileHelm$order = F2(
	function (model, o) {
		return _Utils_Tuple2(
			_Utils_update(
				model,
				{p: model.p + 1}),
			$author$project$MobileHelm$helmOrder(
				_Utils_update(
					o,
					{p: model.p + 1})));
	});
var $elm$core$Basics$clamp = F3(
	function (low, high, number) {
		return (_Utils_cmp(number, low) < 0) ? low : ((_Utils_cmp(number, high) > 0) ? high : number);
	});
var $author$project$Sim$PowerPlant$surfaceKnots = 20.5;
var $author$project$MobileHelm$describe = function (r) {
	var heading = function (n) {
		return $author$project$UiText$compass(n) + '°';
	};
	var depth = function (n) {
		return $elm$core$String$fromInt(
			$elm$core$Basics$round(n)) + ' m';
	};
	var _v0 = r.bb ? _Utils_Tuple2(-3, 10) : _Utils_Tuple2(-4, 17);
	var low = _v0.a;
	var high = _v0.b;
	var v = r.ia;
	var throttle = $elm$core$String$fromInt(
		$elm$core$Basics$round(
			$author$project$Sim$PowerPlant$throttlePercent(v.k9))) + '%';
	var speedText = A2($author$project$Sim$Text$toFixed, 1, v.ko);
	var actualLever = (r.bb || (v.ko <= 0)) ? v.ko : ((v.ko * 17) / $author$project$Sim$PowerPlant$surfaceKnots);
	return {
		at: r.at,
		kd: {
			kr: depth(v.kd),
			dj: 'REQ ' + depth(v.k8)
		},
		ko: {
			kr: speedText + ' kn',
			dj: r.bb ? ('REQ ' + (A2($author$project$Sim$Text$toFixed, 1, v.k9) + ' kn')) : ('THR ' + throttle)
		},
		cN: {
			j2: high,
			j3: low,
			hg: r.bb ? 'Requested ROV speed' : 'Submarine throttle',
			eb: r.bb ? 'Requested ROV speed' : r.i3,
			aA: v.k9,
			kr: A3($elm$core$Basics$clamp, 0, 100, ((actualLever - low) / (high - low)) * 100),
			db: !r.ir,
			k$: r.bb ? ('Actual ' + (speedText + ('; requested ' + (A2($author$project$Sim$Text$toFixed, 1, v.k9) + ' knots')))) : (throttle + (' throttle, actual ' + (speedText + ' knots')))
		},
		kI: {
			kr: heading(v.kI),
			dj: 'REQ ' + heading(v.lg)
		},
		c_: r.ir,
		b5: r.cU,
		dB: r.bb ? 'Set ROV speed' : 'Set submarine throttle'
	};
};
var $author$project$MobileHelm$update = F2(
	function (msg, model) {
		switch (msg.$) {
			case 0:
				var r = msg.a;
				return _Utils_Tuple2(
					_Utils_update(
						model,
						{
							O: $author$project$MobileHelm$describe(r)
						}),
					$elm$core$Platform$Cmd$none);
			case 1:
				var axis = msg.a;
				return A2(
					$author$project$MobileHelm$order,
					model,
					_Utils_update(
						$author$project$MobileHelm$none,
						{t: axis, dL: 'order'}));
			case 2:
				var v = msg.a;
				var speed = model.cC ? $author$project$Sim$PowerPlant$throttleDetent(v) : v;
				return A2(
					$author$project$MobileHelm$order,
					model,
					_Utils_update(
						$author$project$MobileHelm$none,
						{t: 'speed', dL: 'speed', aA: speed}));
			case 3:
				var detent = msg.a;
				return _Utils_Tuple2(
					_Utils_update(
						model,
						{cC: detent}),
					$elm$core$Platform$Cmd$none);
			default:
				return A2(
					$author$project$MobileHelm$order,
					model,
					_Utils_update(
						$author$project$MobileHelm$none,
						{dL: 'rovStop'}));
		}
	});
var $author$project$MobileHelm$helmReading = _Platform_incomingPort(
	'helmReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (engineHint) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (rovTouch) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (vehicle) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (enabled) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (held) {
											return A2(
												$elm$json$Json$Decode$andThen,
												function (rov) {
													return $elm$json$Json$Decode$succeed(
														{bb: rov, at: held, cU: enabled, ia: vehicle, ir: rovTouch, i3: engineHint});
												},
												A2($elm$json$Json$Decode$field, 'rov', $elm$json$Json$Decode$bool));
										},
										A2(
											$elm$json$Json$Decode$field,
											'held',
											$elm$json$Json$Decode$list($elm$json$Json$Decode$string)));
								},
								A2($elm$json$Json$Decode$field, 'enabled', $elm$json$Json$Decode$bool));
						},
						A2(
							$elm$json$Json$Decode$field,
							'vehicle',
							A2(
								$elm$json$Json$Decode$andThen,
								function (targetHeading) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (targetSpeed) {
											return A2(
												$elm$json$Json$Decode$andThen,
												function (targetDepth) {
													return A2(
														$elm$json$Json$Decode$andThen,
														function (heading) {
															return A2(
																$elm$json$Json$Decode$andThen,
																function (speed) {
																	return A2(
																		$elm$json$Json$Decode$andThen,
																		function (depth) {
																			return $elm$json$Json$Decode$succeed(
																				{kd: depth, ko: speed, kI: heading, k8: targetDepth, k9: targetSpeed, lg: targetHeading});
																		},
																		A2($elm$json$Json$Decode$field, 'depth', $elm$json$Json$Decode$float));
																},
																A2($elm$json$Json$Decode$field, 'speed', $elm$json$Json$Decode$float));
														},
														A2($elm$json$Json$Decode$field, 'heading', $elm$json$Json$Decode$float));
												},
												A2($elm$json$Json$Decode$field, 'targetDepth', $elm$json$Json$Decode$float));
										},
										A2($elm$json$Json$Decode$field, 'targetSpeed', $elm$json$Json$Decode$float));
								},
								A2($elm$json$Json$Decode$field, 'targetHeading', $elm$json$Json$Decode$float))));
				},
				A2($elm$json$Json$Decode$field, 'rovTouch', $elm$json$Json$Decode$bool));
		},
		A2($elm$json$Json$Decode$field, 'engineHint', $elm$json$Json$Decode$string)));
var $author$project$MobileHelm$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2(
				{
					p: 0,
					cC: true,
					O: {
						at: _List_Nil,
						kd: {kr: '', dj: ''},
						ko: {kr: '', dj: ''},
						cN: {j2: 17, j3: -4, hg: 'Submarine throttle', eb: '', aA: 4, kr: 0, db: true, k$: ''},
						kI: {kr: '', dj: ''},
						c_: false,
						b5: false,
						dB: 'Set requested speed'
					}
				},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$MobileHelm$view,
		kC: $author$project$MobileHelm$update,
		lf: function (_v1) {
			return $author$project$MobileHelm$helmReading($author$project$MobileHelm$Read);
		}
	});
var $author$project$GunControl$Read = function (a) {
	return {$: 0, a: a};
};
var $author$project$GunControl$Choose = function (a) {
	return {$: 1, a: a};
};
var $author$project$GunControl$Deploy = {$: 3};
var $author$project$GunControl$before = {cj: 0, ek: 0, kB: '', hO: 0, c1: _List_Nil, fK: false, fS: false};
var $author$project$GunControl$OpenSight = {$: 2};
var $author$project$GunControl$targetLabel = function (target) {
	return target.cn + (' · ' + (target.ib ? ($elm$core$String$fromInt(
		$elm$core$Basics$round(target.en)) + ' M ALT') : (A2($author$project$Sim$Text$toFixed, 1, target.en / 1000) + ' KM')));
};
var $author$project$GunControl$view = function (model) {
	var visible = function (show) {
		return A2(
			$elm$core$Maybe$withDefault,
			'',
			A2($elm$core$Maybe$map, show, model.O));
	};
	var r = A2($elm$core$Maybe$withDefault, $author$project$GunControl$before, model.O);
	var choice = F2(
		function (key, caption) {
			return _Utils_Tuple2(
				key,
				A2(
					$elm$html$Html$option,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$value(key),
							$elm$html$Html$Attributes$selected(
							_Utils_eq(key, r.kB))
						]),
					_List_fromArray(
						[
							$elm$html$Html$text(caption)
						])));
		});
	var unavailable = ((r.kB !== '') && (!A2(
		$elm$core$List$any,
		function (target) {
			return _Utils_eq(target.dE, r.kB);
		},
		r.c1))) ? _List_fromArray(
		[
			A2(choice, r.kB, 'TARGET OUT OF SIGHT OR RANGE')
		]) : _List_Nil;
	return A2(
		$elm$html$Html$div,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$class('gun-panel')
			]),
		_List_fromArray(
			[
				A2(
				$elm$html$Html$section,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('countermeasures'),
						A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Countermeasures')
					]),
				_List_fromArray(
					[
						A2(
						$elm$html$Html$div,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$class('section-heading')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text('COUNTERMEASURES')
							])),
						A2(
						$elm$html$Html$button,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('decoy'),
								$elm$html$Html$Attributes$class('text-button'),
								$elm$html$Html$Attributes$disabled(!r.fS),
								$elm$html$Html$Events$onClick($author$project$GunControl$Deploy)
							]),
						_List_fromArray(
							[
								$elm$html$Html$text('DEPLOY NOISEMAKER '),
								A2(
								$elm$html$Html$span,
								_List_fromArray(
									[
										$elm$html$Html$Attributes$id('decoy-count')
									]),
								_List_fromArray(
									[
										$elm$html$Html$text(
										visible(
											function (reading) {
												return $elm$core$String$fromInt(reading.ek) + ' LEFT';
											}))
									]))
							]))
					])),
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('gun-control')
					]),
				_List_fromArray(
					[
						A2(
						$elm$html$Html$div,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$class('section-heading')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text('DECK GUN '),
								A2(
								$elm$html$Html$span,
								_List_fromArray(
									[
										$elm$html$Html$Attributes$id('gun-ammo')
									]),
								_List_fromArray(
									[
										$elm$html$Html$text(
										visible(
											A2(
												$elm$core$Basics$composeR,
												function ($) {
													return $.cj;
												},
												$elm$core$String$fromInt)))
									]))
							])),
						A2(
						$elm$html$Html$p,
						_List_Nil,
						_List_fromArray(
							[
								$elm$html$Html$text('Surface and open Gun. Select a visual contact for automatic aim, or drag to aim manually. Hold FIRE. Every fifth round is a tracer.')
							])),
						A2(
						$elm$html$Html$label,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$for('gun-target')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text('VISUAL TARGET')
							])),
						A3(
						$elm$html$Html$Keyed$node,
						'select',
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('gun-target'),
								A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Deck gun visual target'),
								A2(
								$elm$html$Html$Events$on,
								'change',
								A2($elm$json$Json$Decode$map, $author$project$GunControl$Choose, $elm$html$Html$Events$targetValue))
							]),
						A2(
							$elm$core$List$cons,
							A2(choice, '', 'MANUAL AIM'),
							_Utils_ap(
								A2(
									$elm$core$List$map,
									function (t) {
										return A2(
											choice,
											t.dE,
											$author$project$GunControl$targetLabel(t));
									},
									r.c1),
								unavailable))),
						A2(
						$elm$html$Html$button,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('open-gun'),
								$elm$html$Html$Attributes$disabled(!r.fK),
								$elm$html$Html$Events$onClick($author$project$GunControl$OpenSight)
							]),
						_List_fromArray(
							[
								$elm$html$Html$text('OPEN GUN SIGHT')
							]))
					]))
			]));
};
var $author$project$GunControl$gunOrder = _Platform_outgoingPort(
	'gunOrder',
	function ($) {
		return $elm$json$Json$Encode$object(
			_List_fromArray(
				[
					_Utils_Tuple2(
					'seq',
					$elm$json$Json$Encode$int($.p)),
					_Utils_Tuple2(
					'kind',
					$elm$json$Json$Encode$string($.dL)),
					_Utils_Tuple2(
					'target',
					$elm$json$Json$Encode$string($.kB))
				]));
	});
var $author$project$GunControl$update = F2(
	function (msg, model) {
		switch (msg.$) {
			case 0:
				var reading = msg.a;
				var _v1 = model.bH;
				if (!_v1.$) {
					var chosen = _v1.a;
					return (_Utils_cmp(reading.hO, model.p) > -1) ? _Utils_Tuple2(
						_Utils_update(
							model,
							{
								bH: $elm$core$Maybe$Nothing,
								O: $elm$core$Maybe$Just(reading)
							}),
						$elm$core$Platform$Cmd$none) : _Utils_Tuple2(
						_Utils_update(
							model,
							{
								O: $elm$core$Maybe$Just(
									_Utils_update(
										reading,
										{kB: chosen}))
							}),
						$elm$core$Platform$Cmd$none);
				} else {
					return _Utils_Tuple2(
						_Utils_update(
							model,
							{
								O: $elm$core$Maybe$Just(reading)
							}),
						$elm$core$Platform$Cmd$none);
				}
			case 1:
				var chosen = msg.a;
				return _Utils_Tuple2(
					_Utils_update(
						model,
						{
							p: model.p + 1,
							bH: $elm$core$Maybe$Just(chosen),
							O: A2(
								$elm$core$Maybe$map,
								function (r) {
									return _Utils_update(
										r,
										{kB: chosen});
								},
								model.O)
						}),
					$author$project$GunControl$gunOrder(
						{p: model.p + 1, dL: 'target', kB: chosen}));
			case 2:
				return _Utils_Tuple2(
					model,
					$author$project$GunControl$gunOrder(
						{p: model.p, dL: 'open', kB: ''}));
			default:
				return _Utils_Tuple2(
					model,
					$author$project$GunControl$gunOrder(
						{p: model.p, dL: 'decoy', kB: ''}));
		}
	});
var $author$project$GunControl$gunReading = _Platform_incomingPort(
	'gunReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (decoyEnabled) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (openEnabled) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (targets) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (handled) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (target) {
											return A2(
												$elm$json$Json$Decode$andThen,
												function (decoys) {
													return A2(
														$elm$json$Json$Decode$andThen,
														function (ammo) {
															return $elm$json$Json$Decode$succeed(
																{cj: ammo, ek: decoys, kB: target, hO: handled, c1: targets, fK: openEnabled, fS: decoyEnabled});
														},
														A2($elm$json$Json$Decode$field, 'ammo', $elm$json$Json$Decode$int));
												},
												A2($elm$json$Json$Decode$field, 'decoys', $elm$json$Json$Decode$int));
										},
										A2($elm$json$Json$Decode$field, 'target', $elm$json$Json$Decode$string));
								},
								A2($elm$json$Json$Decode$field, 'handled', $elm$json$Json$Decode$int));
						},
						A2(
							$elm$json$Json$Decode$field,
							'targets',
							$elm$json$Json$Decode$list(
								A2(
									$elm$json$Json$Decode$andThen,
									function (aircraft) {
										return A2(
											$elm$json$Json$Decode$andThen,
											function (meters) {
												return A2(
													$elm$json$Json$Decode$andThen,
													function (name) {
														return A2(
															$elm$json$Json$Decode$andThen,
															function (id) {
																return $elm$json$Json$Decode$succeed(
																	{dE: id, cn: name, en: meters, ib: aircraft});
															},
															A2($elm$json$Json$Decode$field, 'id', $elm$json$Json$Decode$string));
													},
													A2($elm$json$Json$Decode$field, 'name', $elm$json$Json$Decode$string));
											},
											A2($elm$json$Json$Decode$field, 'meters', $elm$json$Json$Decode$float));
									},
									A2($elm$json$Json$Decode$field, 'aircraft', $elm$json$Json$Decode$bool)))));
				},
				A2($elm$json$Json$Decode$field, 'openEnabled', $elm$json$Json$Decode$bool));
		},
		A2($elm$json$Json$Decode$field, 'decoyEnabled', $elm$json$Json$Decode$bool)));
var $author$project$GunControl$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2(
				{p: 0, bH: $elm$core$Maybe$Nothing, O: $elm$core$Maybe$Nothing},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$GunControl$view,
		kC: $author$project$GunControl$update,
		lf: function (_v1) {
			return $author$project$GunControl$gunReading($author$project$GunControl$Read);
		}
	});
var $author$project$EndMission$Read = function (a) {
	return {$: 0, a: a};
};
var $author$project$EndMission$Answer = function (a) {
	return {$: 1, a: a};
};
var $author$project$EndMission$Unsuccessful = 1;
var $author$project$EndMission$PartialSuccess = 0;
var $author$project$EndMission$credit = function (r) {
	return r.hW ? 0 : 1;
};
var $author$project$EndMission$creditText = function (c) {
	if (!c) {
		return 'Ending now records a partial success.';
	} else {
		return 'Nothing toward the objective is aboard yet. Ending now records an unsuccessful patrol.';
	}
};
var $author$project$EndMission$objectiveLine = function (r) {
	var objective = A2(
		$elm$core$Maybe$withDefault,
		'Mission',
		A2(
			$elm$core$Maybe$map,
			A2(
				$elm$core$Basics$composeR,
				$author$project$PatrolMission$briefing,
				function ($) {
					return $.km;
				}),
			$author$project$PatrolMission$fromId(r.hT)));
	return 'You are surfaced at extraction, but the objective is not complete: ' + (objective + '.');
};
var $author$project$EndMission$view = function (reading) {
	return A2(
		$elm$html$Html$div,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$class('end-mission')
			]),
		_List_fromArray(
			[
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('report-heading'),
						$elm$html$Html$Attributes$tabindex(-1),
						$elm$html$Html$Attributes$autofocus(true)
					]),
				_List_fromArray(
					[
						A2(
						$elm$html$Html$span,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$class('eyebrow')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text('EXTRACTION')
							])),
						A2(
						$elm$html$Html$h2,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('end-mission-title')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text('End mission?')
							]))
					])),
				function () {
				if (!reading.$) {
					var r = reading.a;
					return A2(
						$elm$html$Html$div,
						_List_Nil,
						_List_fromArray(
							[
								A2(
								$elm$html$Html$p,
								_List_fromArray(
									[
										$elm$html$Html$Attributes$id('end-mission-objective')
									]),
								_List_fromArray(
									[
										$elm$html$Html$text(
										$author$project$EndMission$objectiveLine(r))
									])),
								A2(
								$elm$html$Html$p,
								_List_fromArray(
									[
										$elm$html$Html$Attributes$id('end-mission-credit')
									]),
								_List_fromArray(
									[
										$elm$html$Html$text(
										$author$project$EndMission$creditText(
											$author$project$EndMission$credit(r)))
									]))
							]));
				} else {
					return A2($elm$html$Html$div, _List_Nil, _List_Nil);
				}
			}(),
				A2(
				$elm$html$Html$p,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('end-mission-note')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('Keep patrolling to go on. You will be asked again after leaving and re-entering extraction.')
					])),
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('end-mission-actions')
					]),
				_List_fromArray(
					[
						A2(
						$elm$html$Html$button,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('end-mission-confirm'),
								$elm$html$Html$Attributes$class('start-button'),
								$elm$html$Html$Events$onClick(
								$author$project$EndMission$Answer('end'))
							]),
						_List_fromArray(
							[
								$elm$html$Html$text('END MISSION')
							])),
						A2(
						$elm$html$Html$button,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('end-mission-continue'),
								$elm$html$Html$Attributes$class('resume-button'),
								$elm$html$Html$Events$onClick(
								$author$project$EndMission$Answer('continue'))
							]),
						_List_fromArray(
							[
								$elm$html$Html$text('KEEP PATROLLING')
							]))
					]))
			]));
};
var $author$project$EndMission$endMissionOrder = _Platform_outgoingPort('endMissionOrder', $elm$json$Json$Encode$string);
var $author$project$EndMission$update = F2(
	function (msg, reading) {
		if (!msg.$) {
			var next = msg.a;
			return _Utils_Tuple2(
				$elm$core$Maybe$Just(next),
				$elm$core$Platform$Cmd$none);
		} else {
			var answer = msg.a;
			return _Utils_Tuple2(
				reading,
				$author$project$EndMission$endMissionOrder(answer));
		}
	});
var $author$project$EndMission$endMissionReading = _Platform_incomingPort(
	'endMissionReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (partial) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (mission) {
					return $elm$json$Json$Decode$succeed(
						{hT: mission, hW: partial});
				},
				A2($elm$json$Json$Decode$field, 'mission', $elm$json$Json$Decode$string));
		},
		A2($elm$json$Json$Decode$field, 'partial', $elm$json$Json$Decode$bool)));
var $author$project$EndMission$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2($elm$core$Maybe$Nothing, $elm$core$Platform$Cmd$none);
		},
		kb: $author$project$EndMission$view,
		kC: $author$project$EndMission$update,
		lf: function (_v1) {
			return $author$project$EndMission$endMissionReading($author$project$EndMission$Read);
		}
	});
var $author$project$ChartTools$Read = function (a) {
	return {$: 0, a: a};
};
var $author$project$ChartTools$Give = function (a) {
	return {$: 1, a: a};
};
var $author$project$ChartTools$describe = function (r) {
	var homeLabel = (r.hT === 'sneaky-seamen') ? 'PLOT GATE B' : (((r.hT === 'tiebreaker') && (!r.fr)) ? 'AWAIT FLEET CLEARANCE' : 'PLOT EXTRACTION');
	return {
		bd: {hg: homeLabel, ax: !r.ei, cU: r.fI},
		aw: r.aw,
		ax: _Utils_eq(
			$author$project$UiStation$fromKey(r.kb),
			$elm$core$Maybe$Just(2)),
		a1: r.a1,
		a4: r.a4
	};
};
var $author$project$ChartTools$view = function (model) {
	var r = $author$project$ChartTools$describe(model);
	return A2(
		$elm$html$Html$div,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$id('chart-tools'),
				$elm$html$Html$Attributes$class('chart-tools'),
				$elm$html$Html$Attributes$classList(
				_List_fromArray(
					[
						_Utils_Tuple2('hidden', !r.ax)
					]))
			]),
		_List_fromArray(
			[
				A2(
				$elm$html$Html$button,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('chart-zoom-out'),
						A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Zoom chart out'),
						$elm$html$Html$Events$onClick(
						$author$project$ChartTools$Give('zoomOut'))
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('−')
					])),
				A2(
				$elm$html$Html$button,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('chart-zoom-in'),
						A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Zoom chart in'),
						$elm$html$Html$Events$onClick(
						$author$project$ChartTools$Give('zoomIn'))
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('+')
					])),
				A2(
				$elm$html$Html$button,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('center-chart'),
						$elm$html$Html$Events$onClick(
						$author$project$ChartTools$Give('center'))
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('CENTER SUB')
					])),
				A2(
				$elm$html$Html$button,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('clear-route'),
						$elm$html$Html$Attributes$disabled(!r.a1),
						$elm$html$Html$Events$onClick(
						$author$project$ChartTools$Give('clear'))
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('CLEAR ROUTE')
					])),
				A2(
				$elm$html$Html$button,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('plot-home'),
						$elm$html$Html$Attributes$hidden(!r.bd.ax),
						$elm$html$Html$Attributes$disabled(!r.bd.cU),
						$elm$html$Html$Events$onClick(
						$author$project$ChartTools$Give('home'))
					]),
				_List_fromArray(
					[
						$elm$html$Html$text(r.bd.hg)
					])),
				A2(
				$elm$html$Html$button,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('recon-place'),
						$elm$html$Html$Attributes$classList(
						_List_fromArray(
							[
								_Utils_Tuple2('hidden', !r.aw)
							])),
						$elm$html$Html$Attributes$disabled(!r.a4),
						$elm$html$Html$Events$onClick(
						$author$project$ChartTools$Give('recon'))
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('RECON AREA')
					]))
			]));
};
var $author$project$ChartTools$chartToolsOrder = _Platform_outgoingPort('chartToolsOrder', $elm$json$Json$Encode$string);
var $author$project$ChartTools$update = F2(
	function (msg, model) {
		if (!msg.$) {
			var r = msg.a;
			return _Utils_Tuple2(r, $elm$core$Platform$Cmd$none);
		} else {
			var kind = msg.a;
			return _Utils_Tuple2(
				model,
				$author$project$ChartTools$chartToolsOrder(kind));
		}
	});
var $author$project$ChartTools$chartToolsReading = _Platform_incomingPort(
	'chartToolsReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (reconEnabled) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (clearEnabled) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (homeEnabled) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (extracting) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (mission) {
											return A2(
												$elm$json$Json$Decode$andThen,
												function (convoy) {
													return A2(
														$elm$json$Json$Decode$andThen,
														function (recon) {
															return A2(
																$elm$json$Json$Decode$andThen,
																function (view) {
																	return $elm$json$Json$Decode$succeed(
																		{kb: view, aw: recon, ei: convoy, hT: mission, fr: extracting, fI: homeEnabled, a1: clearEnabled, a4: reconEnabled});
																},
																A2($elm$json$Json$Decode$field, 'view', $elm$json$Json$Decode$string));
														},
														A2($elm$json$Json$Decode$field, 'recon', $elm$json$Json$Decode$bool));
												},
												A2($elm$json$Json$Decode$field, 'convoy', $elm$json$Json$Decode$bool));
										},
										A2($elm$json$Json$Decode$field, 'mission', $elm$json$Json$Decode$string));
								},
								A2($elm$json$Json$Decode$field, 'extracting', $elm$json$Json$Decode$bool));
						},
						A2($elm$json$Json$Decode$field, 'homeEnabled', $elm$json$Json$Decode$bool));
				},
				A2($elm$json$Json$Decode$field, 'clearEnabled', $elm$json$Json$Decode$bool));
		},
		A2($elm$json$Json$Decode$field, 'reconEnabled', $elm$json$Json$Decode$bool)));
var $author$project$ChartTools$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2(
				{kb: '', aw: false, ei: false, hT: '', fr: false, fI: false, a1: false, a4: false},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$ChartTools$view,
		kC: $author$project$ChartTools$update,
		lf: function (_v1) {
			return $author$project$ChartTools$chartToolsReading($author$project$ChartTools$Read);
		}
	});
var $author$project$ViewHints$view = function (r) {
	return A2(
		$elm$html$Html$div,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$class('view-bottom')
			]),
		_List_fromArray(
			[
				A2(
				$elm$html$Html$span,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('view-hint')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text(r.e)
					])),
				A2(
				$elm$html$Html$span,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('view-range')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text(r.hm)
					]))
			]));
};
var $author$project$ViewHints$describe = function (r) {
	var visibility = 'VISIBILITY ' + (A2($author$project$Sim$Text$toFixed, 1, r.jq / 1000) + ' KM');
	var _v0 = $author$project$UiStation$fromKey(r.kb);
	if (!_v0.$) {
		switch (_v0.a) {
			case 0:
				return {
					e: r.ed ? 'DRAG TO ROTATE SCOPE · WHEEL TO ZOOM' : 'NO OPTICAL SIGNAL',
					hm: visibility
				};
			case 1:
				var _v1 = r.i6;
				switch (_v1) {
					case 'bearings':
						return {e: 'BOW AT TOP · CONTACT BEARINGS RELATIVE TO HULL', hm: visibility};
					case 'scribbler':
						return {e: 'Seafloor strip · newest returns at the top', hm: ''};
					default:
						return {e: 'Forward sweep · elevation increases upward', hm: ''};
				}
			case 2:
				return {
					e: 'DRAG TO PAN · WHEEL TO ZOOM · CLICK TO PLOT',
					hm: 'ZOOM ' + (A2($author$project$Sim$Text$toFixed, 1, r.iy) + '×')
				};
			case 3:
				return r.ed ? {
					e: 'CAMERA FIXED TO ROV NOSE',
					hm: 'HDG ' + ($author$project$UiText$compass(r.jm) + ('° · ' + (A2($author$project$Sim$Text$toFixed, 1, r.i2) + (' KN · ' + (A2($author$project$Sim$Text$toFixed, 0, r.i1) + ' M')))))
				} : {e: 'NO DRONE SIGNAL', hm: ''};
			case 4:
				return {e: 'DRAG TO LOOK AROUND / DOWN · WHEEL FOR BINOCULARS', hm: visibility};
			case 5:
				return {e: 'DRAG TO AIM · HOLD FIRE / J · WATERLINE HITS CAUSE FLOODING', hm: visibility};
			default:
				return {
					e: (r.ic > 0) ? 'SELECT A PHOTOGRAPH TO ENLARGE · NEWEST FIRST' : 'NO PHOTOGRAPHS ARCHIVED',
					hm: visibility
				};
		}
	} else {
		return {e: '', hm: visibility};
	}
};
var $author$project$ViewHints$hintsReading = _Platform_incomingPort(
	'hintsReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (opticalRange) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (droneHeading) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (instrument) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (droneSpeed) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (droneDepth) {
											return A2(
												$elm$json$Json$Decode$andThen,
												function (chartZoom) {
													return A2(
														$elm$json$Json$Decode$andThen,
														function (archived) {
															return A2(
																$elm$json$Json$Decode$andThen,
																function (active) {
																	return A2(
																		$elm$json$Json$Decode$andThen,
																		function (view) {
																			return $elm$json$Json$Decode$succeed(
																				{kb: view, ed: active, ic: archived, iy: chartZoom, i1: droneDepth, i2: droneSpeed, i6: instrument, jm: droneHeading, jq: opticalRange});
																		},
																		A2($elm$json$Json$Decode$field, 'view', $elm$json$Json$Decode$string));
																},
																A2($elm$json$Json$Decode$field, 'active', $elm$json$Json$Decode$bool));
														},
														A2($elm$json$Json$Decode$field, 'archived', $elm$json$Json$Decode$int));
												},
												A2($elm$json$Json$Decode$field, 'chartZoom', $elm$json$Json$Decode$float));
										},
										A2($elm$json$Json$Decode$field, 'droneDepth', $elm$json$Json$Decode$float));
								},
								A2($elm$json$Json$Decode$field, 'droneSpeed', $elm$json$Json$Decode$float));
						},
						A2($elm$json$Json$Decode$field, 'instrument', $elm$json$Json$Decode$string));
				},
				A2($elm$json$Json$Decode$field, 'droneHeading', $elm$json$Json$Decode$float));
		},
		A2($elm$json$Json$Decode$field, 'opticalRange', $elm$json$Json$Decode$float)));
var $author$project$ViewHints$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2(
				{e: 'DRAG TO LOOK AROUND / SCROLL TO ZOOM', hm: 'VISIBILITY 6.5 KM'},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$ViewHints$view,
		kC: F2(
			function (reading, _v1) {
				return _Utils_Tuple2(
					$author$project$ViewHints$describe(reading),
					$elm$core$Platform$Cmd$none);
			}),
		lf: function (_v2) {
			return $author$project$ViewHints$hintsReading($elm$core$Basics$identity);
		}
	});
var $author$project$Soundings$advice = function (level) {
	switch (level) {
		case 0:
			return 'CLEAR BELOW';
		case 1:
			return 'SHALLOW CLEARANCE';
		case 2:
			return 'DANGER · RISE';
		default:
			return 'BOTTOM CONTACT';
	}
};
var $author$project$Soundings$styling = function (level) {
	switch (level) {
		case 0:
			return {cB: false, cQ: false};
		case 1:
			return {cB: false, cQ: true};
		case 2:
			return {cB: true, cQ: true};
		default:
			return {cB: true, cQ: true};
	}
};
var $author$project$Soundings$describe = function (r) {
	return {
		ke: r.ke,
		e4: $elm$core$String$fromInt(
			$elm$core$Basics$round(r.dS)) + ' km/h WIND',
		aj: r.aj,
		f2: A2($author$project$Sim$Text$toFixed, 0, r.aj) + ' m',
		go: (r.dp > 0) ? (A2($author$project$Sim$Text$toFixed, 0, r.dp) + ' m') : 'LAND'
	};
};
var $author$project$Soundings$Clear = 0;
var $author$project$Soundings$Danger = 2;
var $author$project$Soundings$Contact = 3;
var $author$project$Soundings$Shallow = 1;
var $author$project$Soundings$clearance = function (below) {
	return (below < 0) ? 3 : ((below < 10) ? 2 : ((below < 30) ? 1 : 0));
};
var $author$project$Soundings$view = function (reading) {
	var r = $author$project$Soundings$describe(reading);
	var level = $author$project$Soundings$clearance(r.aj);
	var look = $author$project$Soundings$styling(level);
	return A2(
		$elm$html$Html$section,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$id('soundings'),
				$elm$html$Html$Attributes$classList(
				_List_fromArray(
					[
						_Utils_Tuple2('soundings-strip', true),
						_Utils_Tuple2('caution', look.cQ),
						_Utils_Tuple2('danger', look.cB)
					])),
				A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Seafloor soundings')
			]),
		_List_fromArray(
			[
				A2(
				$elm$html$Html$div,
				_List_Nil,
				_List_fromArray(
					[
						A2(
						$elm$html$Html$span,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('below-label')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text(
								r.ke ? 'BELOW DRONE' : 'BELOW KEEL')
							])),
						A2(
						$elm$html$Html$strong,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('below-keel')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text(r.f2)
							]))
					])),
				A2(
				$elm$html$Html$div,
				_List_Nil,
				_List_fromArray(
					[
						A2(
						$elm$html$Html$span,
						_List_Nil,
						_List_fromArray(
							[
								$elm$html$Html$text('WATER DEPTH')
							])),
						A2(
						$elm$html$Html$strong,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('water-depth')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text(r.go)
							]))
					])),
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('soundings-advice')
					]),
				_List_fromArray(
					[
						A2(
						$elm$html$Html$span,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('seabed-advice'),
								A2($elm$html$Html$Attributes$attribute, 'aria-live', 'polite')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text(
								$author$project$Soundings$advice(level))
							])),
						A2(
						$elm$html$Html$small,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('wind-value')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text(r.e4)
							]))
					]))
			]));
};
var $author$project$Soundings$initial = {dS: 9, ke: false, aj: 213, dp: 230};
var $author$project$Soundings$soundingsReading = _Platform_incomingPort(
	'soundingsReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (waterDepth) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (belowKeel) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (drone) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (wind) {
									return $elm$json$Json$Decode$succeed(
										{dS: wind, ke: drone, aj: belowKeel, dp: waterDepth});
								},
								A2($elm$json$Json$Decode$field, 'wind', $elm$json$Json$Decode$float));
						},
						A2($elm$json$Json$Decode$field, 'drone', $elm$json$Json$Decode$bool));
				},
				A2($elm$json$Json$Decode$field, 'belowKeel', $elm$json$Json$Decode$float));
		},
		A2($elm$json$Json$Decode$field, 'waterDepth', $elm$json$Json$Decode$float)));
var $author$project$Soundings$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2($author$project$Soundings$initial, $elm$core$Platform$Cmd$none);
		},
		kb: $author$project$Soundings$view,
		kC: F2(
			function (reading, _v1) {
				return _Utils_Tuple2(reading, $elm$core$Platform$Cmd$none);
			}),
		lf: function (_v2) {
			return $author$project$Soundings$soundingsReading($elm$core$Basics$identity);
		}
	});
var $author$project$SonarTabs$label = function (instrument) {
	switch (instrument) {
		case 0:
			return 'Bearings';
		case 1:
			return 'Scribbler';
		default:
			return 'Painter';
	}
};
var $author$project$SonarTabs$Painter = 2;
var $author$project$SonarTabs$Bearings = 0;
var $author$project$SonarTabs$Scribbler = 1;
var $author$project$SonarTabs$chooseSonar = _Platform_outgoingPort('chooseSonar', $elm$json$Json$Encode$string);
var $author$project$SonarTabs$restoreSonarTab = _Platform_incomingPort('restoreSonarTab', $elm$json$Json$Decode$string);
var $author$project$SonarTabs$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2(0, $elm$core$Platform$Cmd$none);
		},
		kb: function (selected) {
			var tab = function (instrument) {
				return A2(
					$elm$html$Html$button,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$type_('button'),
							$elm$html$Html$Events$onClick(instrument),
							A2(
							$elm$html$Html$Attributes$attribute,
							'aria-pressed',
							_Utils_eq(selected, instrument) ? 'true' : 'false')
						]),
					_List_fromArray(
						[
							$elm$html$Html$text(
							$author$project$SonarTabs$label(instrument))
						]));
			};
			return A2(
				$elm$html$Html$div,
				_List_Nil,
				_List_fromArray(
					[
						A2(
						$elm$html$Html$div,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$class('sonar-tabs'),
								A2($elm$html$Html$Attributes$attribute, 'role', 'group'),
								A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Sonar instruments')
							]),
						A2(
							$elm$core$List$map,
							tab,
							_List_fromArray(
								[0, 1, 2]))),
						function () {
						if (selected === 1) {
							return A2(
								$elm$html$Html$div,
								_List_fromArray(
									[
										$elm$html$Html$Attributes$class('scribbler-key'),
										A2($elm$html$Html$Attributes$attribute, 'id', 'scribbler-key')
									]),
								_List_fromArray(
									[
										$elm$html$Html$text('The center magnifies the seabed under your keel. Scroll to review.')
									]));
						} else {
							return $elm$html$Html$text('');
						}
					}()
					]));
		},
		kC: F2(
			function (instrument, _v2) {
				return _Utils_Tuple2(
					instrument,
					$author$project$SonarTabs$chooseSonar(
						$elm$core$String$toLower(
							$author$project$SonarTabs$label(instrument))));
			}),
		lf: function (_v3) {
			return $author$project$SonarTabs$restoreSonarTab(
				function (name) {
					switch (name) {
						case 'scribbler':
							return 1;
						case 'painter':
							return 2;
						default:
							return 0;
					}
				});
		}
	});
var $author$project$SeedEntry$Read = function (a) {
	return {$: 0, a: a};
};
var $author$project$SeedEntry$Give = function (a) {
	return {$: 5, a: a};
};
var $author$project$SeedEntry$Typed = function (a) {
	return {$: 4, a: a};
};
var $author$project$SeedEntry$Blurred = {$: 3};
var $author$project$SeedEntry$Focused = {$: 2};
var $elm$html$Html$Attributes$pattern = $elm$html$Html$Attributes$stringProperty('pattern');
var $author$project$SeedEntry$view = function (model) {
	return A2(
		$elm$html$Html$div,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$class('patrol-code')
			]),
		_List_fromArray(
			[
				A2(
				$elm$html$Html$label,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$for('patrol-seed')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('NEW PATROL SEED')
					])),
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('seed-actions')
					]),
				_List_fromArray(
					[
						A2(
						$elm$html$Html$input,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('patrol-seed'),
								A2($elm$html$Html$Attributes$attribute, 'inputmode', 'numeric'),
								$elm$html$Html$Attributes$pattern('[0-9]*'),
								A2($elm$html$Html$Attributes$attribute, 'autocomplete', 'off'),
								A2($elm$html$Html$Attributes$attribute, 'aria-label', 'New patrol seed'),
								$elm$html$Html$Attributes$value(
								A2($author$project$TypedField$shown, model.O.av, model.i)),
								$elm$html$Html$Events$onFocus($author$project$SeedEntry$Focused),
								$elm$html$Html$Events$onBlur($author$project$SeedEntry$Blurred),
								$elm$html$Html$Events$onInput($author$project$SeedEntry$Typed),
								$elm$html$Html$Events$onClick(
								$author$project$SeedEntry$Give('copyField'))
							]),
						_List_Nil),
						A2(
						$elm$html$Html$button,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$type_('button'),
								$elm$html$Html$Attributes$id('copy-seed'),
								$elm$html$Html$Events$onClick(
								$author$project$SeedEntry$Give('copy'))
							]),
						_List_fromArray(
							[
								$elm$html$Html$text('Copy')
							])),
						A2(
						$elm$html$Html$button,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$type_('button'),
								$elm$html$Html$Attributes$id('new-seed'),
								$elm$html$Html$Events$onClick(
								$author$project$SeedEntry$Give('renew'))
							]),
						_List_fromArray(
							[
								$elm$html$Html$text('New Seed')
							]))
					])),
				A2(
				$elm$html$Html$small,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('seed-status'),
						A2($elm$html$Html$Attributes$attribute, 'role', 'status')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text(model.O.et)
					]))
			]));
};
var $author$project$SeedEntry$Parse = function (a) {
	return {$: 1, a: a};
};
var $elm$core$String$trim = _String_trim;
var $author$project$SeedEntry$parse = function (text) {
	var digits = $elm$core$String$trim(text);
	if (digits === '') {
		return {az: true, aA: $elm$core$Maybe$Nothing};
	} else {
		if (($elm$core$String$length(digits) <= 10) && A2(
			$elm$core$String$all,
			function (c) {
				return (c >= '0') && (c <= '9');
			},
			digits)) {
			var _v0 = $elm$core$String$toInt(digits);
			if (!_v0.$) {
				var number = _v0.a;
				return (number <= 4294967295) ? {
					az: true,
					aA: $elm$core$Maybe$Just(number)
				} : {az: false, aA: $elm$core$Maybe$Nothing};
			} else {
				return {az: false, aA: $elm$core$Maybe$Nothing};
			}
		} else {
			return {az: false, aA: $elm$core$Maybe$Nothing};
		}
	}
};
var $author$project$SeedEntry$seedOrder = _Platform_outgoingPort(
	'seedOrder',
	function ($) {
		return $elm$json$Json$Encode$object(
			_List_fromArray(
				[
					_Utils_Tuple2(
					'seq',
					$elm$json$Json$Encode$int($.p)),
					_Utils_Tuple2(
					'kind',
					$elm$json$Json$Encode$string($.dL)),
					_Utils_Tuple2(
					'seed',
					function ($) {
						return A3($elm$core$Maybe$destruct, $elm$json$Json$Encode$null, $elm$json$Json$Encode$int, $);
					}($.dO)),
					_Utils_Tuple2(
					'text',
					$elm$json$Json$Encode$string($.av))
				]));
	});
var $author$project$SeedEntry$parsedSeed = _Platform_outgoingPort(
	'parsedSeed',
	function ($) {
		return $elm$json$Json$Encode$object(
			_List_fromArray(
				[
					_Utils_Tuple2(
					'id',
					$elm$json$Json$Encode$int($.dE)),
					_Utils_Tuple2(
					'parsed',
					function ($) {
						return $elm$json$Json$Encode$object(
							_List_fromArray(
								[
									_Utils_Tuple2(
									'valid',
									$elm$json$Json$Encode$bool($.az)),
									_Utils_Tuple2(
									'value',
									function ($) {
										return A3($elm$core$Maybe$destruct, $elm$json$Json$Encode$null, $elm$json$Json$Encode$int, $);
									}($.aA))
								]));
					}($.hC))
				]));
	});
var $author$project$SeedEntry$update = F2(
	function (msg, model) {
		switch (msg.$) {
			case 0:
				var r = msg.a;
				return _Utils_Tuple2(
					_Utils_update(
						model,
						{
							i: A2($author$project$TypedField$read, r.hO, model.i),
							O: r
						}),
					$elm$core$Platform$Cmd$none);
			case 1:
				var request = msg.a;
				return _Utils_Tuple2(
					model,
					$author$project$SeedEntry$parsedSeed(
						{
							dE: request.dE,
							hC: $author$project$SeedEntry$parse(request.av)
						}));
			case 2:
				return _Utils_Tuple2(
					_Utils_update(
						model,
						{
							i: $author$project$TypedField$focus(model.i)
						}),
					$elm$core$Platform$Cmd$none);
			case 3:
				return _Utils_Tuple2(
					_Utils_update(
						model,
						{
							i: A2($author$project$TypedField$blur, model.O.hO, model.i)
						}),
					$elm$core$Platform$Cmd$none);
			case 4:
				var text = msg.a;
				var field = A2($author$project$TypedField$typed, text, model.i);
				return _Utils_Tuple2(
					_Utils_update(
						model,
						{i: field}),
					$author$project$SeedEntry$seedOrder(
						{p: field.p, dL: 'typed', dO: $elm$core$Maybe$Nothing, av: text}));
			default:
				var kind = msg.a;
				return _Utils_Tuple2(
					model,
					$author$project$SeedEntry$seedOrder(
						{
							p: model.i.p,
							dL: kind,
							dO: $author$project$SeedEntry$parse(
								A2($author$project$TypedField$shown, model.O.av, model.i)).aA,
							av: ''
						}));
		}
	});
var $author$project$SeedEntry$parseSeed = _Platform_incomingPort(
	'parseSeed',
	A2(
		$elm$json$Json$Decode$andThen,
		function (text) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (id) {
					return $elm$json$Json$Decode$succeed(
						{dE: id, av: text});
				},
				A2($elm$json$Json$Decode$field, 'id', $elm$json$Json$Decode$int));
		},
		A2($elm$json$Json$Decode$field, 'text', $elm$json$Json$Decode$string)));
var $author$project$SeedEntry$seedReading = _Platform_incomingPort(
	'seedReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (handled) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (status) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (text) {
							return $elm$json$Json$Decode$succeed(
								{av: text, et: status, hO: handled});
						},
						A2($elm$json$Json$Decode$field, 'text', $elm$json$Json$Decode$string));
				},
				A2($elm$json$Json$Decode$field, 'status', $elm$json$Json$Decode$string));
		},
		A2($elm$json$Json$Decode$field, 'handled', $elm$json$Json$Decode$int)));
var $author$project$SeedEntry$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2(
				{
					i: $author$project$TypedField$init,
					O: {av: '', et: '', hO: 0}
				},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$SeedEntry$view,
		kC: $author$project$SeedEntry$update,
		lf: function (_v1) {
			return $elm$core$Platform$Sub$batch(
				_List_fromArray(
					[
						$author$project$SeedEntry$seedReading($author$project$SeedEntry$Read),
						$author$project$SeedEntry$parseSeed($author$project$SeedEntry$Parse)
					]));
		}
	});
var $author$project$RedBeacon$view = function (r) {
	return A2(
		$elm$html$Html$span,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$id('red-beacon'),
				$elm$html$Html$Attributes$classList(
				_List_fromArray(
					[
						_Utils_Tuple2('lit', r.cg)
					])),
				A2($elm$html$Html$Attributes$attribute, 'aria-label', r.hg),
				A2($elm$html$Html$Attributes$attribute, 'role', 'img')
			]),
		_List_fromArray(
			[
				A2(
				$elm$html$Html$span,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('beacon-lens'),
						A2($elm$html$Html$Attributes$attribute, 'aria-hidden', 'true')
					]),
				_List_Nil),
				A2(
				$elm$html$Html$span,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('beacon-rotor'),
						A2($elm$html$Html$Attributes$attribute, 'aria-hidden', 'true')
					]),
				_List_Nil)
			]));
};
var $author$project$RedBeacon$describe = function (r) {
	var lit = (!r.eN) && (r.gq || ((r.jE > 0) || (r.jN || (r.h8 > 0))));
	return {
		cg: lit,
		hg: r.gq ? 'Red alert · Critical battery' : (lit ? 'Red alert' : 'Red alert off')
	};
};
var $author$project$RedBeacon$beaconReading = _Platform_incomingPort(
	'beaconReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (criticalBattery) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (seriousRepairs) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (pressureAlarm) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (blackout) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (threats) {
											return $elm$json$Json$Decode$succeed(
												{h8: threats, eN: blackout, jE: pressureAlarm, jN: seriousRepairs, gq: criticalBattery});
										},
										A2($elm$json$Json$Decode$field, 'threats', $elm$json$Json$Decode$int));
								},
								A2($elm$json$Json$Decode$field, 'blackout', $elm$json$Json$Decode$bool));
						},
						A2($elm$json$Json$Decode$field, 'pressureAlarm', $elm$json$Json$Decode$float));
				},
				A2($elm$json$Json$Decode$field, 'seriousRepairs', $elm$json$Json$Decode$bool));
		},
		A2($elm$json$Json$Decode$field, 'criticalBattery', $elm$json$Json$Decode$bool)));
var $author$project$RedBeacon$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2(
				{cg: false, hg: 'Red alert off'},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$RedBeacon$view,
		kC: F2(
			function (reading, _v1) {
				return _Utils_Tuple2(
					$author$project$RedBeacon$describe(reading),
					$elm$core$Platform$Cmd$none);
			}),
		lf: function (_v2) {
			return $author$project$RedBeacon$beaconReading($elm$core$Basics$identity);
		}
	});
var $author$project$LossLayer$bubble = function (index) {
	return {
		l: A2($author$project$Sim$Math$remainder, index * 61.803, 100),
		dP: 7 + (A2($elm$core$Basics$modBy, 8, index) * 4),
		dZ: (-A2($elm$core$Basics$modBy, 13, index)) * 0.47,
		eQ: 5 + (A2($elm$core$Basics$modBy, 7, index) * 0.7)
	};
};
var $author$project$LossLayer$bubbleView = function (index) {
	var geometry = $author$project$LossLayer$bubble(index);
	return A2(
		$elm$html$Html$i,
		_List_fromArray(
			[
				A2(
				$elm$html$Html$Attributes$style,
				'--x',
				$elm$core$String$fromFloat(geometry.l) + '%'),
				A2(
				$elm$html$Html$Attributes$style,
				'--size',
				$elm$core$String$fromInt(geometry.dP) + 'px'),
				A2(
				$elm$html$Html$Attributes$style,
				'--duration',
				$elm$core$String$fromFloat(geometry.eQ) + 's'),
				A2(
				$elm$html$Html$Attributes$style,
				'--delay',
				$elm$core$String$fromFloat(geometry.dZ) + 's')
			]),
		_List_Nil);
};
var $author$project$LossLayer$bubbleCount = 36;
var $author$project$LossLayer$view = function (shown) {
	return A2(
		$elm$html$Html$div,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$id('loss-layer'),
				$elm$html$Html$Attributes$classList(
				_List_fromArray(
					[
						_Utils_Tuple2('loss-layer', true),
						_Utils_Tuple2('hidden', !shown)
					])),
				A2($elm$html$Html$Attributes$attribute, 'aria-hidden', 'true')
			]),
		_List_fromArray(
			[
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$class('loss-cracks')
					]),
				_List_Nil),
				A2(
				$elm$html$Html$div,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('loss-bubbles'),
						$elm$html$Html$Attributes$class('loss-bubbles')
					]),
				A2(
					$elm$core$List$map,
					$author$project$LossLayer$bubbleView,
					A2($elm$core$List$range, 0, $author$project$LossLayer$bubbleCount - 1)))
			]));
};
var $author$project$LossLayer$visible = function (status) {
	return status === 'lost';
};
var $author$project$LossLayer$lossStatus = _Platform_incomingPort('lossStatus', $elm$json$Json$Decode$string);
var $author$project$LossLayer$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2(false, $elm$core$Platform$Cmd$none);
		},
		kb: $author$project$LossLayer$view,
		kC: F2(
			function (status, _v1) {
				return _Utils_Tuple2(
					$author$project$LossLayer$visible(status),
					$elm$core$Platform$Cmd$none);
			}),
		lf: function (_v2) {
			return $author$project$LossLayer$lossStatus($elm$core$Basics$identity);
		}
	});
var $author$project$RovTools$Read = function (a) {
	return {$: 0, a: a};
};
var $author$project$RovTools$Give = function (a) {
	return {$: 1, a: a};
};
var $author$project$RovTools$tools = function (r) {
	return {
		ax: r.bb,
		aM: r.bb ? r.Q.aM : '',
		aR: r.Q.aR,
		dn: (r.hT === 'survey') ? 'SURVEY PHOTO' : 'PHOTO',
		a3: r.Q.a3,
		a5: r.Q.a5,
		s: r.Q.s
	};
};
var $author$project$RovTools$whole = function (n) {
	return $elm$core$String$fromInt(
		$elm$core$Basics$round(n));
};
var $author$project$RovTools$monitor = function (r) {
	return {
		av: function () {
			if ($elm$core$String$isEmpty(r.bJ)) {
				var mode = (r.ke.u === 'return') ? 'RETURNING' : 'DEPLOYED';
				return 'ROV ' + (mode + (' · ' + ($author$project$RovTools$whole(r.$8) + (' / 100 m · ' + ($author$project$RovTools$whole(r.ke.ev) + '% CHARGE')))));
			} else {
				return r.bJ;
			}
		}(),
		ax: r.ie && (!(r.hJ && (r.bb && ((r.ke.u === 'remote') && $elm$core$String$isEmpty(r.bJ))))),
		cB: r.fz,
		cQ: (!$elm$core$String$isEmpty(r.bJ)) && (!r.fz),
		s: r.Q.s
	};
};
var $author$project$RovTools$steering = function (r) {
	return {
		av: (r.Q.ik ? 'Swipe up to pitch down' : 'Swipe up to pitch up') + ' · swipe sideways to turn',
		ax: r.ir && (r.ke.u === 'remote')
	};
};
var $author$project$RovTools$noseLine = function (angle) {
	return 'NOSE ' + ($elm$core$String$fromInt(
		$elm$core$Basics$abs(
			$elm$core$Basics$round(angle))) + ('° ' + ((angle < 0) ? 'DOWN' : 'UP')));
};
var $author$project$RovTools$instruments = function (r) {
	return {
		u: 'ROV ' + $elm$core$String$toUpper(r.ke.u),
		ct: _Utils_ap(
			A2(
				$elm$core$Maybe$withDefault,
				_List_Nil,
				A2(
					$elm$core$Maybe$map,
					A2($elm$core$Basics$composeR, $author$project$RovTools$noseLine, $elm$core$List$singleton),
					r.ke.iI)),
			_List_fromArray(
				[
					'CHARGE ' + ($author$project$RovTools$whole(r.ke.ev) + ('% · HULL ' + ($author$project$RovTools$whole(r.ke.gX) + '%'))),
					'LINK ' + ($author$project$RovTools$whole(r.jY) + ' / 100 M'),
					'MOBILITY ' + ($author$project$RovTools$whole(r.ke.im) + ('% · BUOYANCY ' + ($author$project$RovTools$whole(r.ke.bM) + '%')))
				])),
		ax: r.bb && r.ed
	};
};
var $author$project$RovTools$view = function (_v0) {
	var reading = _v0.O;
	var group = _v0.d1;
	if (group.$ === 1) {
		var name = group.a;
		return A2(
			$elm$html$Html$div,
			_List_fromArray(
				[
					$elm$html$Html$Attributes$class('rov-tools-error')
				]),
			_List_fromArray(
				[
					$elm$html$Html$text('No ROV group is named ' + name)
				]));
	} else {
		switch (group.a) {
			case 0:
				var t = A2(
					$elm$core$Maybe$withDefault,
					{ax: false, aM: '', aR: 'F', dn: 'PHOTO', a3: false, a5: false, s: false},
					A2($elm$core$Maybe$map, $author$project$RovTools$tools, reading));
				return A2(
					$elm$html$Html$div,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('drone-tools'),
							$elm$html$Html$Attributes$class('drone-tools'),
							$elm$html$Html$Attributes$classList(
							_List_fromArray(
								[
									_Utils_Tuple2('hidden', !t.ax)
								]))
						]),
					_List_fromArray(
						[
							A2(
							$elm$html$Html$button,
							_List_fromArray(
								[
									$elm$html$Html$Attributes$id('deploy-drone'),
									$elm$html$Html$Attributes$class('glass-button'),
									$elm$html$Html$Attributes$disabled(!t.a5),
									$elm$html$Html$Events$onClick(
									$author$project$RovTools$Give('deploy'))
								]),
							_List_fromArray(
								[
									$elm$html$Html$text('DEPLOY DRONE')
								])),
							A2(
							$elm$html$Html$button,
							_List_fromArray(
								[
									$elm$html$Html$Attributes$id('recall-drone'),
									$elm$html$Html$Attributes$class('glass-button'),
									$elm$html$Html$Attributes$disabled(!t.s),
									$elm$html$Html$Events$onClick(
									$author$project$RovTools$Give('recall'))
								]),
							_List_fromArray(
								[
									$elm$html$Html$text('RETURN TO SUB')
								])),
							A2(
							$elm$html$Html$button,
							_List_fromArray(
								[
									$elm$html$Html$Attributes$id('drone-photo'),
									$elm$html$Html$Attributes$class('glass-button'),
									$elm$html$Html$Attributes$disabled(!t.a3),
									$elm$html$Html$Events$onClick(
									$author$project$RovTools$Give('photo'))
								]),
							_List_fromArray(
								[
									$elm$html$Html$text(t.dn + ' '),
									A2(
									$elm$html$Html$kbd,
									_List_Nil,
									_List_fromArray(
										[
											$elm$html$Html$text(t.aR)
										]))
								])),
							A2(
							$elm$html$Html$span,
							_List_fromArray(
								[
									$elm$html$Html$Attributes$id('rov-key-hint'),
									$elm$html$Html$Attributes$class('key-only')
								]),
							_List_fromArray(
								[
									$elm$html$Html$text(t.aM)
								]))
						]));
			case 1:
				var m = A2(
					$elm$core$Maybe$withDefault,
					{av: '', ax: false, cB: false, cQ: false, s: false},
					A2($elm$core$Maybe$map, $author$project$RovTools$monitor, reading));
				return A2(
					$elm$html$Html$div,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('drone-monitor'),
							$elm$html$Html$Attributes$class('drone-monitor'),
							$elm$html$Html$Attributes$classList(
							_List_fromArray(
								[
									_Utils_Tuple2('hidden', !m.ax),
									_Utils_Tuple2('danger', m.cB),
									_Utils_Tuple2('caution', m.cQ)
								])),
							A2($elm$html$Html$Attributes$attribute, 'role', 'status')
						]),
					_List_fromArray(
						[
							A2(
							$elm$html$Html$span,
							_List_fromArray(
								[
									$elm$html$Html$Attributes$id('drone-monitor-text')
								]),
							_List_fromArray(
								[
									$elm$html$Html$text(m.av)
								])),
							A2(
							$elm$html$Html$button,
							_List_fromArray(
								[
									$elm$html$Html$Attributes$id('monitor-recall'),
									$elm$html$Html$Attributes$disabled(!m.s),
									$elm$html$Html$Events$onClick(
									$author$project$RovTools$Give('recall'))
								]),
							_List_fromArray(
								[
									$elm$html$Html$text('RECALL')
								])),
							A2(
							$elm$html$Html$button,
							_List_fromArray(
								[
									$elm$html$Html$Attributes$id('monitor-boat'),
									$elm$html$Html$Events$onClick(
									$author$project$RovTools$Give('helm'))
								]),
							_List_fromArray(
								[
									$elm$html$Html$text('SUB HELM')
								]))
						]));
			case 2:
				var i = A2(
					$elm$core$Maybe$withDefault,
					{u: '', ct: _List_Nil, ax: false},
					A2($elm$core$Maybe$map, $author$project$RovTools$instruments, reading));
				return A2(
					$elm$html$Html$div,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('drone-instruments'),
							$elm$html$Html$Attributes$class('drone-instruments'),
							$elm$html$Html$Attributes$classList(
							_List_fromArray(
								[
									_Utils_Tuple2('hidden', !i.ax)
								]))
						]),
					A2(
						$elm$core$List$cons,
						A2(
							$elm$html$Html$b,
							_List_Nil,
							_List_fromArray(
								[
									$elm$html$Html$text(i.u)
								])),
						A2(
							$elm$core$List$map,
							function (line) {
								return A2(
									$elm$html$Html$span,
									_List_Nil,
									_List_fromArray(
										[
											$elm$html$Html$text(line)
										]));
							},
							i.ct)));
			default:
				var hint = A2(
					$elm$core$Maybe$withDefault,
					{av: '', ax: false},
					A2($elm$core$Maybe$map, $author$project$RovTools$steering, reading));
				return A2(
					$elm$html$Html$div,
					_List_fromArray(
						[
							$elm$html$Html$Attributes$id('rov-steering-hint'),
							$elm$html$Html$Attributes$hidden(!hint.ax)
						]),
					_List_fromArray(
						[
							$elm$html$Html$text(hint.av)
						]));
		}
	}
};
var $author$project$RovTools$rovOrder = _Platform_outgoingPort('rovOrder', $elm$json$Json$Encode$string);
var $author$project$RovTools$update = F2(
	function (msg, model) {
		if (!msg.$) {
			var r = msg.a;
			return _Utils_Tuple2(
				_Utils_update(
					model,
					{
						O: $elm$core$Maybe$Just(r)
					}),
				$elm$core$Platform$Cmd$none);
		} else {
			var kind = msg.a;
			return _Utils_Tuple2(
				model,
				$author$project$RovTools$rovOrder(kind));
		}
	});
var $author$project$RovTools$ToolsGroup = 0;
var $author$project$RovTools$MonitorGroup = 1;
var $author$project$RovTools$SteeringGroup = 3;
var $author$project$RovTools$InstrumentsGroup = 2;
var $author$project$RovTools$groupNamed = function (name) {
	switch (name) {
		case 'tools':
			return $elm$core$Result$Ok(0);
		case 'monitor':
			return $elm$core$Result$Ok(1);
		case 'instruments':
			return $elm$core$Result$Ok(2);
		case 'steering':
			return $elm$core$Result$Ok(3);
		default:
			return $elm$core$Result$Err(name);
	}
};
var $author$project$RovTools$rovReading = _Platform_incomingPort(
	'rovReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (instrumentDistance) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (outrunning) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (rovTouch) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (distance) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (deployed) {
											return A2(
												$elm$json$Json$Decode$andThen,
												function (controls) {
													return A2(
														$elm$json$Json$Decode$andThen,
														function (warning) {
															return A2(
																$elm$json$Json$Decode$andThen,
																function (mission) {
																	return A2(
																		$elm$json$Json$Decode$andThen,
																		function (compact) {
																			return A2(
																				$elm$json$Json$Decode$andThen,
																				function (active) {
																					return A2(
																						$elm$json$Json$Decode$andThen,
																						function (drone) {
																							return A2(
																								$elm$json$Json$Decode$andThen,
																								function (rov) {
																									return $elm$json$Json$Decode$succeed(
																										{bb: rov, ke: drone, ed: active, hJ: compact, hT: mission, bJ: warning, Q: controls, ie: deployed, $8: distance, ir: rovTouch, fz: outrunning, jY: instrumentDistance});
																								},
																								A2($elm$json$Json$Decode$field, 'rov', $elm$json$Json$Decode$bool));
																						},
																						A2(
																							$elm$json$Json$Decode$field,
																							'drone',
																							A2(
																								$elm$json$Json$Decode$andThen,
																								function (nosePitch) {
																									return A2(
																										$elm$json$Json$Decode$andThen,
																										function (mobility) {
																											return A2(
																												$elm$json$Json$Decode$andThen,
																												function (buoyancy) {
																													return A2(
																														$elm$json$Json$Decode$andThen,
																														function (battery) {
																															return A2(
																																$elm$json$Json$Decode$andThen,
																																function (mode) {
																																	return A2(
																																		$elm$json$Json$Decode$andThen,
																																		function (hull) {
																																			return $elm$json$Json$Decode$succeed(
																																				{gX: hull, u: mode, ev: battery, bM: buoyancy, im: mobility, iI: nosePitch});
																																		},
																																		A2($elm$json$Json$Decode$field, 'hull', $elm$json$Json$Decode$float));
																																},
																																A2($elm$json$Json$Decode$field, 'mode', $elm$json$Json$Decode$string));
																														},
																														A2($elm$json$Json$Decode$field, 'battery', $elm$json$Json$Decode$float));
																												},
																												A2($elm$json$Json$Decode$field, 'buoyancy', $elm$json$Json$Decode$float));
																										},
																										A2($elm$json$Json$Decode$field, 'mobility', $elm$json$Json$Decode$float));
																								},
																								A2(
																									$elm$json$Json$Decode$field,
																									'nosePitch',
																									$elm$json$Json$Decode$oneOf(
																										_List_fromArray(
																											[
																												$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
																												A2($elm$json$Json$Decode$map, $elm$core$Maybe$Just, $elm$json$Json$Decode$float)
																											]))))));
																				},
																				A2($elm$json$Json$Decode$field, 'active', $elm$json$Json$Decode$bool));
																		},
																		A2($elm$json$Json$Decode$field, 'compact', $elm$json$Json$Decode$bool));
																},
																A2($elm$json$Json$Decode$field, 'mission', $elm$json$Json$Decode$string));
														},
														A2($elm$json$Json$Decode$field, 'warning', $elm$json$Json$Decode$string));
												},
												A2(
													$elm$json$Json$Decode$field,
													'controls',
													A2(
														$elm$json$Json$Decode$andThen,
														function (recallEnabled) {
															return A2(
																$elm$json$Json$Decode$andThen,
																function (deployEnabled) {
																	return A2(
																		$elm$json$Json$Decode$andThen,
																		function (photoEnabled) {
																			return A2(
																				$elm$json$Json$Decode$andThen,
																				function (photoKey) {
																					return A2(
																						$elm$json$Json$Decode$andThen,
																						function (inverted) {
																							return A2(
																								$elm$json$Json$Decode$andThen,
																								function (keyHint) {
																									return $elm$json$Json$Decode$succeed(
																										{aM: keyHint, ik: inverted, aR: photoKey, a3: photoEnabled, a5: deployEnabled, s: recallEnabled});
																								},
																								A2($elm$json$Json$Decode$field, 'keyHint', $elm$json$Json$Decode$string));
																						},
																						A2($elm$json$Json$Decode$field, 'inverted', $elm$json$Json$Decode$bool));
																				},
																				A2($elm$json$Json$Decode$field, 'photoKey', $elm$json$Json$Decode$string));
																		},
																		A2($elm$json$Json$Decode$field, 'photoEnabled', $elm$json$Json$Decode$bool));
																},
																A2($elm$json$Json$Decode$field, 'deployEnabled', $elm$json$Json$Decode$bool));
														},
														A2($elm$json$Json$Decode$field, 'recallEnabled', $elm$json$Json$Decode$bool))));
										},
										A2($elm$json$Json$Decode$field, 'deployed', $elm$json$Json$Decode$bool));
								},
								A2($elm$json$Json$Decode$field, 'distance', $elm$json$Json$Decode$float));
						},
						A2($elm$json$Json$Decode$field, 'rovTouch', $elm$json$Json$Decode$bool));
				},
				A2($elm$json$Json$Decode$field, 'outrunning', $elm$json$Json$Decode$bool));
		},
		A2($elm$json$Json$Decode$field, 'instrumentDistance', $elm$json$Json$Decode$float)));
var $author$project$RovTools$main = $elm$browser$Browser$element(
	{
		j8: function (name) {
			return _Utils_Tuple2(
				{
					d1: $author$project$RovTools$groupNamed(name),
					O: $elm$core$Maybe$Nothing
				},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$RovTools$view,
		kC: $author$project$RovTools$update,
		lf: function (_v0) {
			return $author$project$RovTools$rovReading($author$project$RovTools$Read);
		}
	});
var $author$project$HelmAxis$Read = function (a) {
	return {$: 0, a: a};
};
var $author$project$HelmAxis$Turn = function (a) {
	return {$: 4, a: a};
};
var $author$project$HelmAxis$Slide = function (a) {
	return {$: 2, a: a};
};
var $author$project$HelmAxis$Choose = function (a) {
	return {$: 3, a: a};
};
var $author$project$HelmAxis$number = $elm$core$String$fromFloat;
var $author$project$HelmAxis$Dragging = function (a) {
	return {$: 1, a: a};
};
var $author$project$HelmAxis$view = function (model) {
	var _v0 = model.O;
	if (_v0.$ === 1) {
		return A2(
			$elm$html$Html$div,
			_List_fromArray(
				[
					$elm$html$Html$Attributes$class('axis-controls')
				]),
			_List_Nil);
	} else {
		var r = _v0.a;
		var nudgeButtons = F2(
			function (reading, before) {
				return A2(
					$elm$core$List$map,
					function (n) {
						return A2(
							$elm$html$Html$button,
							_List_fromArray(
								[
									$elm$html$Html$Attributes$id(n.dE),
									A2($elm$html$Html$Attributes$attribute, 'aria-label', n.dH),
									$elm$html$Html$Attributes$disabled(!reading.cU),
									$elm$html$Html$Events$onClick(
									$author$project$HelmAxis$Turn(n.dD))
								]),
							_List_fromArray(
								[
									$elm$html$Html$text(n.hg)
								]));
					},
					A2(
						$elm$core$List$filter,
						function (n) {
							return _Utils_eq(n.eh, before);
						},
						model.j.eo));
			});
		var axis = model.j.t;
		return A2(
			$elm$html$Html$div,
			_List_fromArray(
				[
					$elm$html$Html$Attributes$class('axis-controls')
				]),
			_Utils_ap(
				_List_fromArray(
					[
						A2(
						$elm$html$Html$div,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$class('control-label')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text(model.j.eb + ' '),
								A2(
								$elm$html$Html$span,
								_List_Nil,
								_List_fromArray(
									[
										$elm$html$Html$text(model.j.dR)
									]))
							])),
						A2(
						$elm$html$Html$div,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$class('big-value')
							]),
						_Utils_ap(
							A2(nudgeButtons, r, true),
							A2(
								$elm$core$List$cons,
								A2(
									$elm$html$Html$b,
									_List_fromArray(
										[
											$elm$html$Html$Attributes$id(axis + '-value')
										]),
									_List_fromArray(
										[
											$elm$html$Html$text(r.aA)
										])),
								_Utils_ap(
									(model.j.$7 === '') ? _List_Nil : _List_fromArray(
										[
											A2(
											$elm$html$Html$span,
											_List_fromArray(
												[
													$elm$html$Html$Attributes$id(model.j.$7),
													A2($elm$html$Html$Attributes$style, 'color', r.le)
												]),
											_List_fromArray(
												[
													$elm$html$Html$text(r.kS)
												]))
										]),
									A2(nudgeButtons, r, false))))),
						A2(
						$elm$html$Html$div,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$class('dual-range'),
								A2(
								$elm$html$Html$Attributes$attribute,
								'style',
								'--actual:' + ($author$project$HelmAxis$number(r.lb) + '%'))
							]),
						_List_fromArray(
							[
								A2(
								$elm$html$Html$input,
								_List_fromArray(
									[
										A2($elm$html$Html$Attributes$attribute, 'aria-label', r.kV),
										A2($elm$html$Html$Attributes$attribute, 'aria-description', 'White tick actual; gold tick requested'),
										$elm$html$Html$Attributes$type_('range'),
										$elm$html$Html$Attributes$id(axis),
										$elm$html$Html$Attributes$min(
										$author$project$HelmAxis$number(r.j3)),
										$elm$html$Html$Attributes$max(
										$author$project$HelmAxis$number(r.j2)),
										$elm$html$Html$Attributes$step(
										$author$project$HelmAxis$number(r.ka)),
										$elm$html$Html$Attributes$value(
										$author$project$HelmAxis$number(r.dj)),
										A2(
										$elm$html$Html$Attributes$attribute,
										'data-actual',
										$author$project$HelmAxis$number(r.kr)),
										A2(
										$elm$html$Html$Attributes$attribute,
										'data-requested',
										$author$project$HelmAxis$number(r.dj)),
										A2($elm$html$Html$Attributes$attribute, 'aria-valuetext', r.k$),
										$elm$html$Html$Attributes$disabled(!r.cU),
										A2(
										$elm$html$Html$Events$on,
										'pointerdown',
										$elm$json$Json$Decode$succeed(
											$author$project$HelmAxis$Dragging(true))),
										A2(
										$elm$html$Html$Events$on,
										'keydown',
										$elm$json$Json$Decode$succeed(
											$author$project$HelmAxis$Dragging(false))),
										A2(
										$elm$html$Html$Events$on,
										'input',
										A2(
											$elm$json$Json$Decode$map,
											$author$project$HelmAxis$Slide,
											A2(
												$elm$json$Json$Decode$at,
												_List_fromArray(
													['target', 'valueAsNumber']),
												$elm$json$Json$Decode$float)))
									]),
								_List_Nil),
								A2(
								$elm$html$Html$i,
								_List_fromArray(
									[
										$elm$html$Html$Attributes$class('actual-tick'),
										A2($elm$html$Html$Attributes$attribute, 'aria-hidden', 'true')
									]),
								_List_Nil)
							])),
						A2(
						$elm$html$Html$span,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$class('ordered'),
								$elm$html$Html$Attributes$id(axis + '-order')
							]),
						_List_fromArray(
							[
								A2(
								$elm$html$Html$span,
								_List_Nil,
								_List_fromArray(
									[
										$elm$html$Html$text(r.j0)
									])),
								A2(
								$elm$html$Html$span,
								_List_Nil,
								_List_fromArray(
									[
										$elm$html$Html$text(r.j4)
									]))
							]))
					]),
				$elm$core$List$isEmpty(r.hY) ? _List_Nil : _List_fromArray(
					[
						A2(
						$elm$html$Html$div,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$class(model.j.fZ)
							]),
						A2(
							$elm$core$List$map,
							function (p) {
								return A2(
									$elm$html$Html$button,
									_List_fromArray(
										[
											A2(
											$elm$html$Html$Attributes$attribute,
											'data-' + axis,
											$author$project$HelmAxis$number(p.aA)),
											$elm$html$Html$Attributes$disabled(!r.cU),
											$elm$html$Html$Events$onClick(
											$author$project$HelmAxis$Choose(p.aA))
										]),
									_List_fromArray(
										[
											$elm$html$Html$text(p.hg)
										]));
							},
							r.hY))
					])));
	}
};
var $author$project$HelmAxis$axisOrder = _Platform_outgoingPort(
	'axisOrder',
	function ($) {
		return $elm$json$Json$Encode$object(
			_List_fromArray(
				[
					_Utils_Tuple2(
					'seq',
					$elm$json$Json$Encode$int($.p)),
					_Utils_Tuple2(
					'axis',
					$elm$json$Json$Encode$string($.t)),
					_Utils_Tuple2(
					'kind',
					$elm$json$Json$Encode$string($.dL)),
					_Utils_Tuple2(
					'value',
					$elm$json$Json$Encode$float($.aA))
				]));
	});
var $author$project$HelmAxis$give = F3(
	function (amount, detent, model) {
		var order = ((model.j.t === 'speed') && detent) ? $author$project$Sim$PowerPlant$throttleDetent(amount) : amount;
		var seq = model.p + 1;
		return _Utils_Tuple2(
			_Utils_update(
				model,
				{
					p: seq,
					bH: $elm$core$Maybe$Just(amount),
					O: A2(
						$elm$core$Maybe$map,
						function (r) {
							return _Utils_update(
								r,
								{dj: amount});
						},
						model.O)
				}),
			$author$project$HelmAxis$axisOrder(
				{p: seq, t: model.j.t, dL: 'set', aA: order}));
	});
var $author$project$HelmReadout$Preset = F2(
	function (label, value) {
		return {hg: label, aA: value};
	});
var $author$project$HelmReadout$depthBand = function (r) {
	return $author$project$Sim$VehicleStatus$isSurfaced(r.j7) ? 'SURFACED' : (r.ke ? 'ROV' : ((r.j7.kd <= 15) ? 'SCOPE' : ((r.j7.kd > 220) ? 'STRAIN' : 'SUBMERGED')));
};
var $author$project$HelmReadout$speedBand = function (r) {
	return r.ke ? ((r.j7.ko < 0) ? 'ASTERN' : 'ROV') : ((r.kh < 28) ? 'QUIET' : ((r.kh < 55) ? 'AUDIBLE' : 'LOUD'));
};
var $author$project$HelmReadout$describe = F2(
	function (which, r) {
		var range = A2($author$project$HelmReadout$limits, which, r.ke);
		var _v0 = A2($author$project$HelmReadout$positions, which, r.j7);
		var actual = _v0.a;
		var requested = _v0.b;
		var tick = ((which === 2) && ((!r.ke) && (actual > 0))) ? ((actual * 17) / $author$project$Sim$PowerPlant$surfaceKnots) : actual;
		var figures = {
			kr: A2($author$project$Sim$Text$toFixed, 1, actual),
			dj: A2($author$project$Sim$Text$toFixed, 1, requested)
		};
		var base = {
			j0: 'ACT ' + figures.kr,
			j2: range.j2,
			j3: range.j3,
			j4: 'REQ ' + figures.dj,
			ka: range.ka,
			aA: figures.kr,
			kr: actual,
			cU: r.cU,
			hO: r.hO,
			hY: _List_Nil,
			kS: '',
			kV: 'Requested heading',
			dj: requested,
			k$: 'Actual ' + (figures.kr + ('; requested ' + figures.dj)),
			lb: A3($author$project$Sim$Math$clamp, 0, 100, ((tick - range.j3) / (range.j2 - range.j3)) * 100),
			le: ''
		};
		switch (which) {
			case 0:
				var heading = $author$project$UiText$compass(actual);
				return _Utils_update(
					base,
					{
						j0: 'ACT ' + (heading + '°'),
						j4: 'REQ ' + ($author$project$UiText$compass(requested) + '°'),
						aA: heading
					});
			case 1:
				return _Utils_update(
					base,
					{
						j0: 'ACT ' + (A2($author$project$Sim$Text$toFixed, 0, actual) + ' m'),
						j4: 'REQ ' + (A2($author$project$Sim$Text$toFixed, 0, requested) + ' m'),
						aA: $elm$core$String$fromInt(
							$elm$core$Basics$round(actual)),
						hY: _List_fromArray(
							[
								A2($author$project$HelmReadout$Preset, 'SURFACE', 0),
								A2($author$project$HelmReadout$Preset, 'SCOPE', 12),
								A2($author$project$HelmReadout$Preset, 'DIVE', 90)
							]),
						kS: $author$project$HelmReadout$depthBand(r),
						kV: 'Requested depth'
					});
			default:
				var throttle = $elm$core$String$fromInt(
					$elm$core$Basics$round(
						$author$project$Sim$PowerPlant$throttlePercent(requested))) + '%';
				return _Utils_update(
					base,
					{
						j0: base.j0 + ' kn',
						j4: r.ke ? (base.j4 + ' kn') : ('THR ' + throttle),
						kS: $author$project$HelmReadout$speedBand(r),
						kV: r.ke ? 'Requested ROV speed' : 'Submarine throttle',
						k$: r.ke ? base.k$ : (throttle + (' throttle, actual ' + (figures.kr + ' knots'))),
						le: ((!r.ke) && (r.kh > 55)) ? 'var(--red)' : 'var(--green)'
					});
		}
	});
var $author$project$HelmAxis$update = F2(
	function (msg, model) {
		switch (msg.$) {
			case 0:
				var raw = msg.a;
				var _v1 = $author$project$HelmReadout$axis(model.j.t);
				if (_v1.$ === 1) {
					return _Utils_Tuple2(model, $elm$core$Platform$Cmd$none);
				} else {
					var which = _v1.a;
					var reading = A2($author$project$HelmReadout$describe, which, raw);
					var _v2 = model.bH;
					if (!_v2.$) {
						var amount = _v2.a;
						return (_Utils_cmp(reading.hO, model.p) > -1) ? _Utils_Tuple2(
							_Utils_update(
								model,
								{
									bH: $elm$core$Maybe$Nothing,
									O: $elm$core$Maybe$Just(reading)
								}),
							$elm$core$Platform$Cmd$none) : _Utils_Tuple2(
							_Utils_update(
								model,
								{
									O: $elm$core$Maybe$Just(
										_Utils_update(
											reading,
											{dj: amount}))
								}),
							$elm$core$Platform$Cmd$none);
					} else {
						return _Utils_Tuple2(
							_Utils_update(
								model,
								{
									O: $elm$core$Maybe$Just(reading)
								}),
							$elm$core$Platform$Cmd$none);
					}
				}
			case 1:
				var pointer = msg.a;
				return _Utils_Tuple2(
					_Utils_update(
						model,
						{cC: pointer}),
					$elm$core$Platform$Cmd$none);
			case 2:
				var amount = msg.a;
				return A3($author$project$HelmAxis$give, amount, model.cC, model);
			case 3:
				var amount = msg.a;
				return A3($author$project$HelmAxis$give, amount, false, model);
			default:
				var by = msg.a;
				return _Utils_Tuple2(
					model,
					$author$project$HelmAxis$axisOrder(
						{p: model.p, t: model.j.t, dL: 'nudge', aA: by}));
		}
	});
var $author$project$HelmAxis$axisReading = _Platform_incomingPort(
	'axisReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (handled) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (enabled) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (noise) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (drone) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (helm) {
											return $elm$json$Json$Decode$succeed(
												{j7: helm, ke: drone, kh: noise, cU: enabled, hO: handled});
										},
										A2(
											$elm$json$Json$Decode$field,
											'helm',
											A2(
												$elm$json$Json$Decode$andThen,
												function (targetHeading) {
													return A2(
														$elm$json$Json$Decode$andThen,
														function (targetSpeed) {
															return A2(
																$elm$json$Json$Decode$andThen,
																function (targetDepth) {
																	return A2(
																		$elm$json$Json$Decode$andThen,
																		function (heading) {
																			return A2(
																				$elm$json$Json$Decode$andThen,
																				function (speed) {
																					return A2(
																						$elm$json$Json$Decode$andThen,
																						function (depth) {
																							return $elm$json$Json$Decode$succeed(
																								{kd: depth, ko: speed, kI: heading, k8: targetDepth, k9: targetSpeed, lg: targetHeading});
																						},
																						A2($elm$json$Json$Decode$field, 'depth', $elm$json$Json$Decode$float));
																				},
																				A2($elm$json$Json$Decode$field, 'speed', $elm$json$Json$Decode$float));
																		},
																		A2($elm$json$Json$Decode$field, 'heading', $elm$json$Json$Decode$float));
																},
																A2($elm$json$Json$Decode$field, 'targetDepth', $elm$json$Json$Decode$float));
														},
														A2($elm$json$Json$Decode$field, 'targetSpeed', $elm$json$Json$Decode$float));
												},
												A2($elm$json$Json$Decode$field, 'targetHeading', $elm$json$Json$Decode$float))));
								},
								A2($elm$json$Json$Decode$field, 'drone', $elm$json$Json$Decode$bool));
						},
						A2($elm$json$Json$Decode$field, 'noise', $elm$json$Json$Decode$float));
				},
				A2($elm$json$Json$Decode$field, 'enabled', $elm$json$Json$Decode$bool));
		},
		A2($elm$json$Json$Decode$field, 'handled', $elm$json$Json$Decode$int)));
var $author$project$HelmAxis$main = $elm$browser$Browser$element(
	{
		j8: function (flags) {
			return _Utils_Tuple2(
				{p: 0, j: flags, cC: true, bH: $elm$core$Maybe$Nothing, O: $elm$core$Maybe$Nothing},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$HelmAxis$view,
		kC: $author$project$HelmAxis$update,
		lf: function (_v0) {
			return $author$project$HelmAxis$axisReading($author$project$HelmAxis$Read);
		}
	});
var $author$project$GunTools$Read = function (a) {
	return {$: 0, a: a};
};
var $author$project$GunTools$Aim = {$: 1};
var $author$project$GunTools$describe = function (r) {
	return {
		at: r.at,
		ax: r.cf,
		d8: (!r.cK) ? 'DECK GUN OFFLINE' : ($elm$core$String$fromInt(r.cj) + (' ROUNDS · ELEV ' + (A2($author$project$Sim$Text$toFixed, 1, r.e8) + '°'))),
		aL: r.aL,
		aZ: r.c5 && r.aZ,
		dA: r.c5 && (r.cf && (r.ed && ((r.cj > 0) && (r.cK > 0))))
	};
};
var $author$project$GunTools$view = function (model) {
	var r = $author$project$GunTools$describe(model);
	return A2(
		$elm$html$Html$div,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$id('gun-tools'),
				$elm$html$Html$Attributes$class('gun-tools'),
				$elm$html$Html$Attributes$classList(
				_List_fromArray(
					[
						_Utils_Tuple2('hidden', !r.ax)
					]))
			]),
		_List_fromArray(
			[
				A2(
				$elm$html$Html$button,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('gun-trigger'),
						A2($elm$html$Html$Attributes$attribute, 'data-key', 'KeyJ'),
						$elm$html$Html$Attributes$class('glass-button primary-glass'),
						$elm$html$Html$Attributes$classList(
						_List_fromArray(
							[
								_Utils_Tuple2('held', r.dA && r.at)
							])),
						A2($elm$html$Html$Attributes$attribute, 'aria-label', 'Hold to fire deck gun'),
						$elm$html$Html$Attributes$disabled(!r.dA)
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('HOLD TO FIRE '),
						A2(
						$elm$html$Html$kbd,
						_List_Nil,
						_List_fromArray(
							[
								$elm$html$Html$text(r.aL)
							]))
					])),
				A2(
				$elm$html$Html$button,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('aim-gun'),
						$elm$html$Html$Attributes$class('glass-button'),
						$elm$html$Html$Attributes$disabled(!r.aZ),
						$elm$html$Html$Events$onClick($author$project$GunTools$Aim)
					]),
				_List_fromArray(
					[
						$elm$html$Html$text('AIM AT SELECTED TARGET')
					])),
				A2(
				$elm$html$Html$span,
				_List_fromArray(
					[
						$elm$html$Html$Attributes$id('gun-sight-status')
					]),
				_List_fromArray(
					[
						$elm$html$Html$text(r.d8)
					]))
			]));
};
var $author$project$GunTools$gunToolsOrder = _Platform_outgoingPort('gunToolsOrder', $elm$json$Json$Encode$string);
var $author$project$GunTools$update = F2(
	function (msg, model) {
		if (!msg.$) {
			var r = msg.a;
			return _Utils_Tuple2(r, $elm$core$Platform$Cmd$none);
		} else {
			return _Utils_Tuple2(
				model,
				$author$project$GunTools$gunToolsOrder('aim'));
		}
	});
var $author$project$GunTools$gunToolsReading = _Platform_incomingPort(
	'gunToolsReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (aimEnabled) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (elevation) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (canIssue) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (fireKey) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (output) {
											return A2(
												$elm$json$Json$Decode$andThen,
												function (active) {
													return A2(
														$elm$json$Json$Decode$andThen,
														function (held) {
															return A2(
																$elm$json$Json$Decode$andThen,
																function (ammo) {
																	return A2(
																		$elm$json$Json$Decode$andThen,
																		function (gun) {
																			return $elm$json$Json$Decode$succeed(
																				{cf: gun, cj: ammo, at: held, ed: active, cK: output, aL: fireKey, c5: canIssue, e8: elevation, aZ: aimEnabled});
																		},
																		A2($elm$json$Json$Decode$field, 'gun', $elm$json$Json$Decode$bool));
																},
																A2($elm$json$Json$Decode$field, 'ammo', $elm$json$Json$Decode$int));
														},
														A2($elm$json$Json$Decode$field, 'held', $elm$json$Json$Decode$bool));
												},
												A2($elm$json$Json$Decode$field, 'active', $elm$json$Json$Decode$bool));
										},
										A2($elm$json$Json$Decode$field, 'output', $elm$json$Json$Decode$float));
								},
								A2($elm$json$Json$Decode$field, 'fireKey', $elm$json$Json$Decode$string));
						},
						A2($elm$json$Json$Decode$field, 'canIssue', $elm$json$Json$Decode$bool));
				},
				A2($elm$json$Json$Decode$field, 'elevation', $elm$json$Json$Decode$float));
		},
		A2($elm$json$Json$Decode$field, 'aimEnabled', $elm$json$Json$Decode$bool)));
var $author$project$GunTools$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2(
				{cf: false, cj: 0, at: false, ed: false, cK: 0, aL: 'J', c5: false, e8: 0, aZ: false},
				$elm$core$Platform$Cmd$none);
		},
		kb: $author$project$GunTools$view,
		kC: $author$project$GunTools$update,
		lf: function (_v1) {
			return $author$project$GunTools$gunToolsReading($author$project$GunTools$Read);
		}
	});
var $author$project$DroneBay$Lost = 0;
var $author$project$DroneBay$Stowed = 1;
var $author$project$DroneBay$Outside = 2;
var $author$project$DroneBay$bay = function (mode) {
	return (mode === 'lost') ? 0 : ((mode === 'stowed') ? 1 : 2);
};
var $author$project$DroneBay$advice = function (r) {
	var _v0 = $author$project$DroneBay$bay(r.u);
	switch (_v0) {
		case 0:
			return r.bW;
		case 1:
			return (r.a2 === '') ? 'READY · 280 M MAX · DEPLOY ≤3 KN' : r.a2;
		default:
			return r.bf + (' / 100 M LINK · BUOYANCY ' + (r.bM + '%'));
	}
};
var $author$project$DroneBay$metric = F2(
	function (name, value) {
		return A2(
			$elm$html$Html$span,
			_List_Nil,
			_List_fromArray(
				[
					$elm$html$Html$text(name + ' '),
					A2(
					$elm$html$Html$b,
					_List_Nil,
					_List_fromArray(
						[
							$elm$html$Html$text(value)
						]))
				]));
	});
var $author$project$DroneBay$view = function (reading) {
	return A2(
		$elm$html$Html$section,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$class('drone-bay')
			]),
		function () {
			if (reading.$ === 1) {
				return _List_fromArray(
					[
						A2(
						$elm$html$Html$div,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$class('section-heading')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text('DRONE BAY '),
								A2(
								$elm$html$Html$span,
								_List_fromArray(
									[
										$elm$html$Html$Attributes$id('drone-bay-mode')
									]),
								_List_fromArray(
									[
										$elm$html$Html$text('STOWED')
									]))
							])),
						A2(
						$elm$html$Html$div,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('drone-bay-metrics')
							]),
						_List_Nil),
						A2(
						$elm$html$Html$p,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('drone-bay-advice')
							]),
						_List_Nil)
					]);
			} else {
				var r = reading.a;
				return _List_fromArray(
					[
						A2(
						$elm$html$Html$div,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$class('section-heading')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text('DRONE BAY '),
								A2(
								$elm$html$Html$span,
								_List_fromArray(
									[
										$elm$html$Html$Attributes$id('drone-bay-mode'),
										$elm$html$Html$Attributes$classList(
										_List_fromArray(
											[
												_Utils_Tuple2(
												'damaged',
												!$author$project$DroneBay$bay(r.u))
											]))
									]),
								_List_fromArray(
									[
										$elm$html$Html$text(
										$elm$core$String$toUpper(r.u))
									]))
							])),
						A2(
						$elm$html$Html$div,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('drone-bay-metrics')
							]),
						A2(
							$elm$core$List$cons,
							A2($author$project$DroneBay$metric, 'CHARGE', r.bv + '%'),
							A2(
								$elm$core$List$map,
								function (part) {
									return A2($author$project$DroneBay$metric, part.cn, part.hg);
								},
								r.bm))),
						A2(
						$elm$html$Html$p,
						_List_fromArray(
							[
								$elm$html$Html$Attributes$id('drone-bay-advice')
							]),
						_List_fromArray(
							[
								$elm$html$Html$text(
								$author$project$DroneBay$advice(r))
							]))
					]);
			}
		}());
};
var $author$project$DroneBay$describe = function (r) {
	var outside = $author$project$DroneBay$bay(r.u) === 2;
	var outsideFigure = function (figure) {
		return outside ? $elm$core$String$fromInt(
			$elm$core$Basics$round(figure)) : '';
	};
	return {
		bf: outsideFigure(r.bf),
		u: r.u,
		bm: A2(
			$elm$core$List$map,
			function (part) {
				return _Utils_update(
					part,
					{
						cn: $elm$core$String$toUpper(part.cn)
					});
			},
			r.bm),
		bv: $elm$core$String$fromInt(
			$elm$core$Basics$round(r.bv)),
		bM: outsideFigure(r.bM),
		bW: (!$author$project$DroneBay$bay(r.u)) ? r.bW : '',
		a2: ($author$project$DroneBay$bay(r.u) === 1) ? r.a2 : ''
	};
};
var $author$project$DroneBay$droneBayReading = _Platform_incomingPort(
	'droneBayReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (deployReason) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (lostReason) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (buoyancy) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (charge) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (parts) {
											return A2(
												$elm$json$Json$Decode$andThen,
												function (mode) {
													return A2(
														$elm$json$Json$Decode$andThen,
														function (link) {
															return $elm$json$Json$Decode$succeed(
																{bf: link, u: mode, bm: parts, bv: charge, bM: buoyancy, bW: lostReason, a2: deployReason});
														},
														A2($elm$json$Json$Decode$field, 'link', $elm$json$Json$Decode$float));
												},
												A2($elm$json$Json$Decode$field, 'mode', $elm$json$Json$Decode$string));
										},
										A2(
											$elm$json$Json$Decode$field,
											'parts',
											$elm$json$Json$Decode$list(
												A2(
													$elm$json$Json$Decode$andThen,
													function (label) {
														return A2(
															$elm$json$Json$Decode$andThen,
															function (name) {
																return $elm$json$Json$Decode$succeed(
																	{cn: name, hg: label});
															},
															A2($elm$json$Json$Decode$field, 'name', $elm$json$Json$Decode$string));
													},
													A2($elm$json$Json$Decode$field, 'label', $elm$json$Json$Decode$string)))));
								},
								A2($elm$json$Json$Decode$field, 'charge', $elm$json$Json$Decode$float));
						},
						A2($elm$json$Json$Decode$field, 'buoyancy', $elm$json$Json$Decode$float));
				},
				A2($elm$json$Json$Decode$field, 'lostReason', $elm$json$Json$Decode$string));
		},
		A2($elm$json$Json$Decode$field, 'deployReason', $elm$json$Json$Decode$string)));
var $author$project$DroneBay$main = $elm$browser$Browser$element(
	{
		j8: function (_v0) {
			return _Utils_Tuple2($elm$core$Maybe$Nothing, $elm$core$Platform$Cmd$none);
		},
		kb: $author$project$DroneBay$view,
		kC: F2(
			function (reading, _v1) {
				return _Utils_Tuple2(
					$elm$core$Maybe$Just(
						$author$project$DroneBay$describe(reading)),
					$elm$core$Platform$Cmd$none);
			}),
		lf: function (_v2) {
			return $author$project$DroneBay$droneBayReading($elm$core$Basics$identity);
		}
	});
var $author$project$Toast$duration = function (override) {
	return A2(
		$elm$core$Maybe$withDefault,
		4500,
		A2(
			$elm$core$Maybe$andThen,
			function (milliseconds) {
				return ((milliseconds >= 1) && (milliseconds <= 60000)) ? $elm$core$Maybe$Just(milliseconds) : $elm$core$Maybe$Nothing;
			},
			A2(
				$elm$core$Maybe$andThen,
				function (raw) {
					return (($elm$core$String$length(raw) <= 5) && A2($elm$core$String$all, $elm$core$Char$isDigit, raw)) ? $elm$core$String$toInt(raw) : $elm$core$Maybe$Nothing;
				},
				override)));
};
var $author$project$Toast$init = function (override) {
	return _Utils_Tuple2(
		{
			p: 0,
			av: '',
			ax: false,
			eK: $author$project$Toast$duration(override),
			ao: false
		},
		$elm$core$Platform$Cmd$none);
};
var $author$project$Toast$view = function (model) {
	return A2(
		$elm$html$Html$div,
		_List_fromArray(
			[
				$elm$html$Html$Attributes$id('toast'),
				A2($elm$html$Html$Attributes$attribute, 'role', 'status'),
				A2(
				$elm$html$Html$Attributes$attribute,
				'data-seq',
				$elm$core$String$fromInt(model.p)),
				$elm$html$Html$Attributes$classList(
				_List_fromArray(
					[
						_Utils_Tuple2('show', model.ax)
					]))
			]),
		_List_fromArray(
			[
				$elm$html$Html$text(model.av)
			]));
};
var $author$project$Toast$Expired = function (a) {
	return {$: 2, a: a};
};
var $author$project$Toast$update = F2(
	function (msg, model) {
		switch (msg.$) {
			case 0:
				var r = msg.a;
				return r.g1 ? _Utils_Tuple2(
					_Utils_update(
						model,
						{p: r.p, av: r.av, ax: true, ao: true}),
					$elm$core$Platform$Cmd$none) : _Utils_Tuple2(
					_Utils_update(
						model,
						{p: r.p, ax: false, ao: false}),
					$elm$core$Platform$Cmd$none);
			case 1:
				var seq = msg.a;
				return (model.ao && _Utils_eq(seq, model.p)) ? _Utils_Tuple2(
					_Utils_update(
						model,
						{ao: false}),
					A2(
						$elm$core$Task$perform,
						function (_v1) {
							return $author$project$Toast$Expired(seq);
						},
						$elm$core$Process$sleep(model.eK))) : _Utils_Tuple2(model, $elm$core$Platform$Cmd$none);
			default:
				var seq = msg.a;
				return _Utils_eq(seq, model.p) ? _Utils_Tuple2(
					_Utils_update(
						model,
						{ax: false}),
					$elm$core$Platform$Cmd$none) : _Utils_Tuple2(model, $elm$core$Platform$Cmd$none);
		}
	});
var $author$project$Toast$Drawn = function (a) {
	return {$: 1, a: a};
};
var $author$project$Toast$Arrived = function (a) {
	return {$: 0, a: a};
};
var $author$project$Toast$toastReading = _Platform_incomingPort(
	'toastReading',
	A2(
		$elm$json$Json$Decode$andThen,
		function (text) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (show) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (seq) {
							return $elm$json$Json$Decode$succeed(
								{p: seq, g1: show, av: text});
						},
						A2($elm$json$Json$Decode$field, 'seq', $elm$json$Json$Decode$int));
				},
				A2($elm$json$Json$Decode$field, 'show', $elm$json$Json$Decode$bool));
		},
		A2($elm$json$Json$Decode$field, 'text', $elm$json$Json$Decode$string)));
var $elm$browser$Browser$AnimationManager$Time = function (a) {
	return {$: 0, a: a};
};
var $elm$browser$Browser$AnimationManager$State = F3(
	function (subs, request, oldTime) {
		return {g4: subs, eB: oldTime, h2: request};
	});
var $elm$browser$Browser$AnimationManager$init = $elm$core$Task$succeed(
	A3($elm$browser$Browser$AnimationManager$State, _List_Nil, $elm$core$Maybe$Nothing, 0));
var $elm$browser$Browser$AnimationManager$now = _Browser_now(0);
var $elm$browser$Browser$AnimationManager$rAF = _Browser_rAF(0);
var $elm$core$Process$kill = _Scheduler_kill;
var $elm$core$Process$spawn = _Scheduler_spawn;
var $elm$core$Platform$sendToSelf = _Platform_sendToSelf;
var $elm$browser$Browser$AnimationManager$onEffects = F3(
	function (router, subs, _v0) {
		var request = _v0.h2;
		var oldTime = _v0.eB;
		var _v1 = _Utils_Tuple2(request, subs);
		if (_v1.a.$ === 1) {
			if (!_v1.b.b) {
				var _v2 = _v1.a;
				return $elm$browser$Browser$AnimationManager$init;
			} else {
				var _v5 = _v1.a;
				return A2(
					$elm$core$Task$andThen,
					function (pid) {
						return A2(
							$elm$core$Task$andThen,
							function (time) {
								return $elm$core$Task$succeed(
									A3(
										$elm$browser$Browser$AnimationManager$State,
										subs,
										$elm$core$Maybe$Just(pid),
										time));
							},
							$elm$browser$Browser$AnimationManager$now);
					},
					$elm$core$Process$spawn(
						A2(
							$elm$core$Task$andThen,
							$elm$core$Platform$sendToSelf(router),
							$elm$browser$Browser$AnimationManager$rAF)));
			}
		} else {
			if (!_v1.b.b) {
				var _v3 = _v1.a;
				var pid = _v3.a;
				return A2(
					$elm$core$Task$andThen,
					function (_v4) {
						return $elm$browser$Browser$AnimationManager$init;
					},
					$elm$core$Process$kill(pid));
			} else {
				var _v6 = _v1.a;
				return $elm$core$Task$succeed(
					A3($elm$browser$Browser$AnimationManager$State, subs, request, oldTime));
			}
		}
	});
var $elm$time$Time$Posix = $elm$core$Basics$identity;
var $elm$time$Time$millisToPosix = $elm$core$Basics$identity;
var $elm$browser$Browser$AnimationManager$onSelfMsg = F3(
	function (router, newTime, _v0) {
		var oldTime = _v0.eB;
		var subs = _v0.g4;
		var send = function (sub) {
			if (!sub.$) {
				var tagger = sub.a;
				return A2(
					$elm$core$Platform$sendToApp,
					router,
					tagger(
						$elm$time$Time$millisToPosix(newTime)));
			} else {
				var tagger = sub.a;
				return A2(
					$elm$core$Platform$sendToApp,
					router,
					tagger(newTime - oldTime));
			}
		};
		return A2(
			$elm$core$Task$andThen,
			function (pid) {
				return A2(
					$elm$core$Task$andThen,
					function (_v1) {
						return $elm$core$Task$succeed(
							A3(
								$elm$browser$Browser$AnimationManager$State,
								subs,
								$elm$core$Maybe$Just(pid),
								newTime));
					},
					$elm$core$Task$sequence(
						A2($elm$core$List$map, send, subs)));
			},
			$elm$core$Process$spawn(
				A2(
					$elm$core$Task$andThen,
					$elm$core$Platform$sendToSelf(router),
					$elm$browser$Browser$AnimationManager$rAF)));
	});
var $elm$browser$Browser$AnimationManager$Delta = function (a) {
	return {$: 1, a: a};
};
var $elm$browser$Browser$AnimationManager$subMap = F2(
	function (func, sub) {
		if (!sub.$) {
			var tagger = sub.a;
			return $elm$browser$Browser$AnimationManager$Time(
				A2($elm$core$Basics$composeL, func, tagger));
		} else {
			var tagger = sub.a;
			return $elm$browser$Browser$AnimationManager$Delta(
				A2($elm$core$Basics$composeL, func, tagger));
		}
	});
_Platform_effectManagers['Browser.AnimationManager'] = _Platform_createManager($elm$browser$Browser$AnimationManager$init, $elm$browser$Browser$AnimationManager$onEffects, $elm$browser$Browser$AnimationManager$onSelfMsg, 0, $elm$browser$Browser$AnimationManager$subMap);
var $elm$browser$Browser$AnimationManager$subscription = _Platform_leaf('Browser.AnimationManager');
var $elm$browser$Browser$AnimationManager$onAnimationFrame = function (tagger) {
	return $elm$browser$Browser$AnimationManager$subscription(
		$elm$browser$Browser$AnimationManager$Time(tagger));
};
var $elm$browser$Browser$Events$onAnimationFrame = $elm$browser$Browser$AnimationManager$onAnimationFrame;
var $author$project$Toast$subscriptions = function (model) {
	return model.ao ? $elm$core$Platform$Sub$batch(
		_List_fromArray(
			[
				$author$project$Toast$toastReading($author$project$Toast$Arrived),
				$elm$browser$Browser$Events$onAnimationFrame(
				function (_v0) {
					return $author$project$Toast$Drawn(model.p);
				})
			])) : $author$project$Toast$toastReading($author$project$Toast$Arrived);
};
var $author$project$Toast$main = $elm$browser$Browser$element(
	{j8: $author$project$Toast$init, kb: $author$project$Toast$view, kC: $author$project$Toast$update, lf: $author$project$Toast$subscriptions});
_Platform_export({'Toast':{'init':$author$project$Toast$main(
	$elm$json$Json$Decode$oneOf(
		_List_fromArray(
			[
				$elm$json$Json$Decode$null($elm$core$Maybe$Nothing),
				A2($elm$json$Json$Decode$map, $elm$core$Maybe$Just, $elm$json$Json$Decode$string)
			])))(0)},'MobileBoatActions':{'init':$author$project$MobileBoatActions$main(
	$elm$json$Json$Decode$succeed(0))(0)},'PressureWarning':{'init':$author$project$PressureWarning$main(
	$elm$json$Json$Decode$succeed(0))(0)},'EngineTelegraph':{'init':$author$project$EngineTelegraph$main(
	$elm$json$Json$Decode$succeed(0))(0)},'TransferPrompt':{'init':$author$project$TransferPrompt$main(
	$elm$json$Json$Decode$succeed(0))(0)},'TorpedoControl':{'init':$author$project$TorpedoControl$main(
	A2(
		$elm$json$Json$Decode$andThen,
		function (maxRun) {
			return $elm$json$Json$Decode$succeed(
				{aE: maxRun});
		},
		A2($elm$json$Json$Decode$field, 'maxRun', $elm$json$Json$Decode$float)))(0)},'PeriscopeTools':{'init':$author$project$PeriscopeTools$main($elm$json$Json$Decode$string)(0)},'HelmPropulsion':{'init':$author$project$HelmPropulsion$main(
	$elm$json$Json$Decode$succeed(0))(0)},'SettingsPanel':{'init':$author$project$SettingsPanel$main(
	$elm$json$Json$Decode$succeed(0))(0)},'ResourcePanel':{'init':$author$project$ResourcePanel$main(
	$elm$json$Json$Decode$succeed(0))(0)},'OperationCard':{'init':$author$project$OperationCard$main(
	$elm$json$Json$Decode$succeed(0))(0)},'MissionPicker':{'init':$author$project$MissionPicker$main(
	A2(
		$elm$json$Json$Decode$andThen,
		function (difficulty) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (selected) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (pauseKey) {
							return $elm$json$Json$Decode$succeed(
								{ag: pauseKey, ai: selected, h: difficulty});
						},
						A2($elm$json$Json$Decode$field, 'pauseKey', $elm$json$Json$Decode$string));
				},
				A2($elm$json$Json$Decode$field, 'selected', $elm$json$Json$Decode$string));
		},
		A2($elm$json$Json$Decode$field, 'difficulty', $elm$json$Json$Decode$value)))(0)},'DeviceProfile':{'init':$author$project$DeviceProfile$main(
	A2(
		$elm$json$Json$Decode$andThen,
		function (touchFirst) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (standalone) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (platform) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (touches) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (agent) {
											return $elm$json$Json$Decode$succeed(
												{dU: agent, eL: touches, eU: platform, am: standalone, U: touchFirst});
										},
										A2($elm$json$Json$Decode$field, 'agent', $elm$json$Json$Decode$string));
								},
								A2($elm$json$Json$Decode$field, 'touches', $elm$json$Json$Decode$int));
						},
						A2($elm$json$Json$Decode$field, 'platform', $elm$json$Json$Decode$string));
				},
				A2($elm$json$Json$Decode$field, 'standalone', $elm$json$Json$Decode$bool));
		},
		A2($elm$json$Json$Decode$field, 'touchFirst', $elm$json$Json$Decode$bool)))(0)},'CurrentPatrol':{'init':$author$project$CurrentPatrol$main(
	$elm$json$Json$Decode$succeed(0))(0)},'ContactsPanel':{'init':$author$project$ContactsPanel$main(
	$elm$json$Json$Decode$succeed(0))(0)},'BoatCondition':{'init':$author$project$BoatCondition$main(
	$elm$json$Json$Decode$succeed(0))(0)},'TimeControls':{'init':$author$project$TimeControls$main(
	$elm$json$Json$Decode$succeed(0))(0)},'StatusTicker':{'init':$author$project$StatusTicker$main(
	$elm$json$Json$Decode$succeed(0))(0)},'StationStrip':{'init':$author$project$StationStrip$main(
	$elm$json$Json$Decode$succeed(0))(0)},'PhotoGallery':{'init':$author$project$PhotoGallery$main(
	$elm$json$Json$Decode$succeed(0))(0)},'PatrolReport':{'init':$author$project$PatrolReport$main(
	$elm$json$Json$Decode$succeed(0))(0)},'MobileVitals':{'init':$author$project$MobileVitals$main(
	$elm$json$Json$Decode$succeed(0))(0)},'MobileFooter':{'init':$author$project$MobileFooter$main(
	$elm$json$Json$Decode$succeed(0))(0)},'MissionBlock':{'init':$author$project$MissionBlock$main(
	$elm$json$Json$Decode$succeed(0))(0)},'FooterStatus':{'init':$author$project$FooterStatus$main(
	$elm$json$Json$Decode$succeed(0))(0)},'CaptainEntry':{'init':$author$project$CaptainEntry$main(
	$elm$json$Json$Decode$succeed(0))(0)},'StatusLines':{'init':$author$project$StatusLines$main($elm$json$Json$Decode$string)(0)},'SoundToggle':{'init':$author$project$SoundToggle$main(
	$elm$json$Json$Decode$succeed(0))(0)},'PhotoDialog':{'init':$author$project$PhotoDialog$main(
	$elm$json$Json$Decode$succeed(0))(0)},'HelmCompass':{'init':$author$project$HelmCompass$main(
	$elm$json$Json$Decode$succeed(0))(0)},'HelmCaption':{'init':$author$project$HelmCaption$main(
	$elm$json$Json$Decode$succeed(0))(0)},'CaptainsLog':{'init':$author$project$CaptainsLog$main(
	$elm$json$Json$Decode$succeed(0))(0)},'WatchStrip':{'init':$author$project$WatchStrip$main(
	$elm$json$Json$Decode$succeed(0))(0)},'ViewHeader':{'init':$author$project$ViewHeader$main(
	$elm$json$Json$Decode$succeed(0))(0)},'StationNav':{'init':$author$project$StationNav$main($elm$json$Json$Decode$bool)(0)},'SonarTools':{'init':$author$project$SonarTools$main(
	$elm$json$Json$Decode$succeed(0))(0)},'ReconPanel':{'init':$author$project$ReconPanel$main(
	$elm$json$Json$Decode$succeed(0))(0)},'PingButton':{'init':$author$project$PingButton$main(
	$elm$json$Json$Decode$succeed(0))(0)},'OrderSheet':{'init':$author$project$OrderSheet$main(
	$elm$json$Json$Decode$succeed(0))(0)},'OrbitTools':{'init':$author$project$OrbitTools$main($elm$json$Json$Decode$string)(0)},'MobileHelm':{'init':$author$project$MobileHelm$main(
	$elm$json$Json$Decode$succeed(0))(0)},'GunControl':{'init':$author$project$GunControl$main(
	$elm$json$Json$Decode$succeed(0))(0)},'EndMission':{'init':$author$project$EndMission$main(
	$elm$json$Json$Decode$succeed(0))(0)},'ChartTools':{'init':$author$project$ChartTools$main(
	$elm$json$Json$Decode$succeed(0))(0)},'ViewHints':{'init':$author$project$ViewHints$main(
	$elm$json$Json$Decode$succeed(0))(0)},'Soundings':{'init':$author$project$Soundings$main(
	$elm$json$Json$Decode$succeed(0))(0)},'SonarTabs':{'init':$author$project$SonarTabs$main(
	$elm$json$Json$Decode$succeed(0))(0)},'SeedEntry':{'init':$author$project$SeedEntry$main(
	$elm$json$Json$Decode$succeed(0))(0)},'RedBeacon':{'init':$author$project$RedBeacon$main(
	$elm$json$Json$Decode$succeed(0))(0)},'LossLayer':{'init':$author$project$LossLayer$main(
	$elm$json$Json$Decode$succeed(0))(0)},'RovTools':{'init':$author$project$RovTools$main($elm$json$Json$Decode$string)(0)},'HelmAxis':{'init':$author$project$HelmAxis$main(
	A2(
		$elm$json$Json$Decode$andThen,
		function (presetsClass) {
			return A2(
				$elm$json$Json$Decode$andThen,
				function (sublabelId) {
					return A2(
						$elm$json$Json$Decode$andThen,
						function (nudges) {
							return A2(
								$elm$json$Json$Decode$andThen,
								function (title) {
									return A2(
										$elm$json$Json$Decode$andThen,
										function (unit) {
											return A2(
												$elm$json$Json$Decode$andThen,
												function (axis) {
													return $elm$json$Json$Decode$succeed(
														{t: axis, dR: unit, eb: title, eo: nudges, $7: sublabelId, fZ: presetsClass});
												},
												A2($elm$json$Json$Decode$field, 'axis', $elm$json$Json$Decode$string));
										},
										A2($elm$json$Json$Decode$field, 'unit', $elm$json$Json$Decode$string));
								},
								A2($elm$json$Json$Decode$field, 'title', $elm$json$Json$Decode$string));
						},
						A2(
							$elm$json$Json$Decode$field,
							'nudges',
							$elm$json$Json$Decode$list(
								A2(
									$elm$json$Json$Decode$andThen,
									function (before) {
										return A2(
											$elm$json$Json$Decode$andThen,
											function (label) {
												return A2(
													$elm$json$Json$Decode$andThen,
													function (aria) {
														return A2(
															$elm$json$Json$Decode$andThen,
															function (id) {
																return A2(
																	$elm$json$Json$Decode$andThen,
																	function (by) {
																		return $elm$json$Json$Decode$succeed(
																			{dD: by, dE: id, dH: aria, hg: label, eh: before});
																	},
																	A2($elm$json$Json$Decode$field, 'by', $elm$json$Json$Decode$float));
															},
															A2($elm$json$Json$Decode$field, 'id', $elm$json$Json$Decode$string));
													},
													A2($elm$json$Json$Decode$field, 'aria', $elm$json$Json$Decode$string));
											},
											A2($elm$json$Json$Decode$field, 'label', $elm$json$Json$Decode$string));
									},
									A2($elm$json$Json$Decode$field, 'before', $elm$json$Json$Decode$bool)))));
				},
				A2($elm$json$Json$Decode$field, 'sublabelId', $elm$json$Json$Decode$string));
		},
		A2($elm$json$Json$Decode$field, 'presetsClass', $elm$json$Json$Decode$string)))(0)},'GunTools':{'init':$author$project$GunTools$main(
	$elm$json$Json$Decode$succeed(0))(0)},'DroneBay':{'init':$author$project$DroneBay$main(
	$elm$json$Json$Decode$succeed(0))(0)}});}(this));
}).call(globalThis);
});

const express = require('express');
const app = express();
const port = 8496;

app.use(express.json());

const stack = [];
const history = [];

const operations = {
    plus: {
        args: 2,
        run: (x, y) => x + y
    },
    minus: {
        args: 2,
        run: (x, y) => x - y
    },
    times: {
        args: 2,
        run: (x, y) => x * y
    },
    divide: {
        args: 2,
        run: (x, y) => {
            if (y === 0) throw new Error('DIVIDE_BY_ZERO');
            return Math.floor(x / y);
        }
    },
    pow: {
        args: 2,
        run: (x, y) => Math.pow(x, y)
    },
    abs: {
        args: 1,
        run: (x) => Math.abs(x)
    },
    fact: {
        args: 1,
        run: (x) => {
            if (x < 0) throw new Error('NEGATIVE_FACTORIAL');
            let result = 1;
            for (let i = 2; i <= x; i++) result *= i;
            return result;
        }
    }
};

function handleOperation(opName, args, flavor) {
    const op = operations[opName.toLowerCase()];
    if (!op) {
        throw { status: 409, message: `Error: unknown operation: ${opName}` };
    }
    if (args.length < op.args) {
        throw { status: 409, message: `Error: Not enough arguments to perform the operation ${opName}` };
    }
    if (args.length > op.args) {
        throw { status: 409, message: `Error: Too many arguments to perform the operation ${opName}` };
    }

    try {
        const result = op.run(...args);
        history.push({ flavor, operation: opName, arguments: args, result });
        return result;
    } catch (err) {
        if (err.message === 'DIVIDE_BY_ZERO') {
            throw { status: 409, message: `Error while performing operation Divide: division by 0` };
        }
        if (err.message === 'NEGATIVE_FACTORIAL') {
            throw { status: 409, message: `Error while performing operation Factorial: not supported for the negative number` };
        }
        throw err;
    }
}

// Health
app.get('/calculator/health', (req, res) => {
    res.status(200).send('OK');
});

app.post('/calculator/independent/calculate', (req, res) => {
    const { arguments: args, operation } = req.body;
    try {
        const result = handleOperation(operation, args, 'INDEPENDENT');
        res.status(200).json({ result });
    } catch (err) {
        res.status(err.status || 500).json({ errorMessage: err.message });
    }
});

app.get('/calculator/stack/size', (req, res) => {
    res.status(200).json({ result: stack.length });
});

app.put('/calculator/stack/arguments', (req, res) => {
    const args = req.body.arguments || [];
    stack.push(...args);
    res.status(200).json({ result: stack.length });
});

app.get('/calculator/stack/operate', (req, res) => {
    const opName = req.query.operation;
    const op = operations[opName?.toLowerCase()];
    if (!op) {
        return res.status(409).json({ errorMessage: `Error: unknown operation: ${opName}` });
    }
    if (stack.length < op.args) {
        return res.status(409).json({
            errorMessage: `Error: cannot implement operation ${opName}. It requires ${op.args} arguments and the stack has only ${stack.length} arguments`
        });
    }

    const args = stack.splice(-op.args).reverse();
    try {
        const result = op.run(...args);
        history.push({ flavor: 'STACK', operation: opName, arguments: args, result });
        res.status(200).json({ result });
    } catch (err) {
        stack.push(...args.reverse());
        if (err.message === 'DIVIDE_BY_ZERO') {
            return res.status(409).json({ errorMessage: `Error while performing operation Divide: division by 0` });
        }
        if (err.message === 'NEGATIVE_FACTORIAL') {
            return res.status(409).json({ errorMessage: `Error while performing operation Factorial: not supported for the negative number` });
        }
        res.status(500).json({ errorMessage: err.message });
    }
});

app.delete('/calculator/stack/arguments', (req, res) => {
    const count = parseInt(req.query.count);
    if (stack.length < count) {
        return res.status(409).json({
            errorMessage: `Error: cannot remove ${count} from the stack. It has only ${stack.length} arguments`
        });
    }
    stack.splice(-count);
    res.status(200).json({ result: stack.length });
});

app.get('/calculator/history', (req, res) => {
    const flavor = req.query.flavor;
    let filtered = history;

    if (flavor === 'STACK') filtered = history.filter(h => h.flavor === 'STACK');
    else if (flavor === 'INDEPENDENT') filtered = history.filter(h => h.flavor === 'INDEPENDENT');

    res.status(200).json({ result: filtered });
});

app.listen(port, () => {
    console.log(`Calculator server is running on http://localhost:${port}`);
});
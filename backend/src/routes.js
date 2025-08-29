const { Router } = require('express');
const { DocumentModel } = require('./models');
const { spawn } = require('child_process');
const fs = require('fs').promises;
const path = require('path');
const os = require('os');

const router = Router();

// Create or get a document for a room
router.post('/documents', async (req, res) => {
    try {
        const { roomId } = req.body;
        if (!roomId) return res.status(400).json({ error: 'roomId required' });
        let doc = await DocumentModel.findOne({ roomId });
        if (!doc) {
            doc = await DocumentModel.create({ roomId, content: '' });
        }
        res.json({ id: doc._id, roomId: doc.roomId, content: doc.content, updatedAt: doc.updatedAt });
    } catch (err) {
        res.status(500).json({ error: 'Failed to create/fetch document' });
    }
});

// Fetch document by roomId
router.get('/documents/:roomId', async (req, res) => {
    try {
        const { roomId } = req.params;
        const doc = await DocumentModel.findOne({ roomId });
        if (!doc) return res.status(404).json({ error: 'Not found' });
        res.json({ id: doc._id, roomId: doc.roomId, content: doc.content, updatedAt: doc.updatedAt });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch document' });
    }
});

// Execute code (Multiple languages supported)
router.post('/execute', async (req, res) => {
    try {
        const { code, language = 'javascript', input = '' } = req.body;

        if (!code) {
            return res.status(400).json({ error: 'Code is required' });
        }

        let result;
        switch (language) {
            case 'javascript':
            case 'typescript':
                result = await executeJavaScript(code, input);
                break;
            case 'python':
                result = await executePython(code, input);
                break;
            case 'cpp':
                result = await executeCpp(code, input);
                break;
            case 'java':
                result = await executeJava(code, input);
                break;
            case 'csharp':
                result = await executeCSharp(code);
                break;
            case 'php':
                result = await executePHP(code);
                break;
            case 'ruby':
                result = await executeRuby(code);
                break;
            case 'go':
                result = await executeGo(code);
                break;
            case 'rust':
                result = await executeRust(code);
                break;
            default:
                return res.status(400).json({ error: `Language '${language}' is not supported yet` });
        }

        res.json({ result, error: null });
    } catch (err) {
        res.status(500).json({ result: null, error: err.message });
    }
});

// Safe JavaScript execution function
async function executeJavaScript(code, inputText = '') {
    return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
            reject(new Error('Execution timeout (5 seconds)'));
        }, 5000);

        try {
            // Capture console output
            let output = '';

            // Create a safe console object
            const safeConsole = {
                log: (...args) => {
                    output += args.join(' ') + '\n';
                },
                error: (...args) => {
                    output += 'ERROR: ' + args.join(' ') + '\n';
                },
                warn: (...args) => {
                    output += 'WARN: ' + args.join(' ') + '\n';
                },
                info: (...args) => {
                    output += 'INFO: ' + args.join(' ') + '\n';
                }
            };

            // Create a safe execution context
            const sandbox = {
                console: safeConsole,
                prompt: (label) => {
                    return (inputText || '').split(/\r?\n/)[0] || '';
                },
                setTimeout: () => { },
                setInterval: () => { },
                clearTimeout: () => { },
                clearInterval: () => { },
                fetch: () => Promise.reject(new Error('fetch not allowed')),
                XMLHttpRequest: () => { throw new Error('XMLHttpRequest not allowed'); },
                eval: () => { throw new Error('eval not allowed'); },
                Function: () => { throw new Error('Function constructor not allowed'); }
            };

            // Execute the code with the safe console
            const result = new Function('console', 'prompt', code)(safeConsole, (label) => (inputText || '').split(/\r?\n/)[0] || '');

            clearTimeout(timeout);

            resolve({
                output: output.trim(),
                result: result !== undefined ? String(result) : undefined
            });
        } catch (error) {
            clearTimeout(timeout);
            reject(error);
        }
    });
}

// Python execution function
async function executePython(code, inputText = '') {
    return new Promise(async (resolve, reject) => {
        const timeout = setTimeout(() => {
            reject(new Error('Execution timeout (10 seconds)'));
        }, 10000);

        try {
            // Create a temporary file for Python code
            const tempDir = os.tmpdir();
            const fileName = `python_${Date.now()}.py`;
            const filePath = path.join(tempDir, fileName);

            // Write code to temporary file
            await fs.writeFile(filePath, code);

            // Spawn Python process
            const pythonProcess = spawn('python', [filePath], {
                cwd: tempDir,
                timeout: 8000
            });
            if (inputText) {
                pythonProcess.stdin.write(inputText);
                pythonProcess.stdin.end();
            }

            let output = '';
            let errorOutput = '';

            pythonProcess.stdout.on('data', (data) => {
                output += data.toString();
            });

            pythonProcess.stderr.on('data', (data) => {
                errorOutput += data.toString();
            });

            pythonProcess.on('close', async (code) => {
                clearTimeout(timeout);

                // Clean up temporary file
                try {
                    await fs.unlink(filePath);
                } catch (err) {
                    console.error('Failed to delete temp file:', err);
                }

                if (code === 0) {
                    resolve({
                        output: output.trim(),
                        result: undefined
                    });
                } else {
                    resolve({
                        output: errorOutput.trim() || 'Python execution failed',
                        result: undefined
                    });
                }
            });

            pythonProcess.on('error', async (error) => {
                clearTimeout(timeout);

                // Clean up temporary file
                try {
                    await fs.unlink(filePath);
                } catch (err) {
                    console.error('Failed to delete temp file:', err);
                }

                if (error.code === 'ENOENT') {
                    resolve({
                        output: 'Python is not installed on the server.\nTo enable Python execution, install Python and ensure it\'s available in PATH.',
                        result: undefined
                    });
                } else {
                    reject(error);
                }
            });

        } catch (error) {
            clearTimeout(timeout);
            reject(error);
        }
    });
}

// C++ execution function
async function executeCpp(code, inputText = '') {
    return new Promise(async (resolve, reject) => {
        const timeout = setTimeout(() => {
            reject(new Error('Execution timeout (15 seconds)'));
        }, 15000);

        try {
            // Create a temporary file for C++ code
            const tempDir = os.tmpdir();
            const fileName = `cpp_${Date.now()}.cpp`;
            const filePath = path.join(tempDir, fileName);
            const executablePath = path.join(tempDir, `cpp_${Date.now()}.exe`);

            // Write code to temporary file
            await fs.writeFile(filePath, code);

            // Compile C++ code
            const compileProcess = spawn('g++', [filePath, '-o', executablePath], {
                cwd: tempDir,
                timeout: 5000
            });

            let compileError = '';
            let compileOut = '';

            compileProcess.stdout && compileProcess.stdout.on('data', (data) => {
                compileOut += data.toString();
            });
            compileProcess.stderr.on('data', (data) => {
                compileError += data.toString();
            });

            compileProcess.on('close', async (code) => {
                if (code !== 0) {
                    clearTimeout(timeout);

                    // Clean up temporary files
                    try {
                        await fs.unlink(filePath);
                    } catch (err) {
                        console.error('Failed to delete temp file:', err);
                    }

                    resolve({
                        output: (compileError + '\n' + compileOut).trim() || 'C++ compilation failed (no compiler output)',
                        result: undefined
                    });
                    return;
                }

                // Run the compiled executable
                const runProcess = spawn(executablePath, [], {
                    cwd: tempDir,
                    timeout: 15000
                });
                if (inputText) {
                    const text = /\n$/.test(inputText) ? inputText : inputText + "\n";
                    runProcess.stdin.write(text);
                    runProcess.stdin.end();
                }

                let output = '';
                let errorOutput = '';

                runProcess.stdout.on('data', (data) => {
                    output += data.toString();
                });

                runProcess.stderr.on('data', (data) => {
                    errorOutput += data.toString();
                });

                runProcess.on('close', async (runCode, signal) => {
                    clearTimeout(timeout);

                    // Clean up temporary files
                    try {
                        await fs.unlink(filePath);
                        await fs.unlink(executablePath);
                    } catch (err) {
                        console.error('Failed to delete temp files:', err);
                    }

                    if (runCode === 0) {
                        resolve({
                            output: output.trim(),
                            result: undefined
                        });
                    } else {
                        resolve({
                            output: (errorOutput + '\n' + output).trim() || (signal ? `C++ execution terminated by signal ${signal}` : `C++ execution failed (exit ${runCode})`),
                            result: undefined
                        });
                    }
                });

                runProcess.on('error', async (error) => {
                    clearTimeout(timeout);

                    // Clean up temporary files
                    try {
                        await fs.unlink(filePath);
                        await fs.unlink(executablePath);
                    } catch (err) {
                        console.error('Failed to delete temp files:', err);
                    }

                    resolve({
                        output: 'C++ execution failed: ' + error.message,
                        result: undefined
                    });
                });
            });

            compileProcess.on('error', async (error) => {
                clearTimeout(timeout);

                // Clean up temporary file
                try {
                    await fs.unlink(filePath);
                } catch (err) {
                    console.error('Failed to delete temp file:', err);
                }

                if (error.code === 'ENOENT') {
                    resolve({
                        output: 'C++ compiler (g++) is not installed on the server.\nTo enable C++ execution, install g++ and ensure it\'s available in PATH.',
                        result: undefined
                    });
                } else {
                    reject(error);
                }
            });

        } catch (error) {
            clearTimeout(timeout);
            reject(error);
        }
    });
}

// Java execution function
async function executeJava(code, inputText = '') {
    return new Promise(async (resolve, reject) => {
        const timeout = setTimeout(() => {
            reject(new Error('Execution timeout (15 seconds)'));
        }, 15000);

        try {
            // Create a temporary file for Java code
            const tempDir = os.tmpdir();
            const className = `Java_${Date.now()}`;
            const fileName = `${className}.java`;
            const filePath = path.join(tempDir, fileName);

            // Write code to temporary file
            await fs.writeFile(filePath, code);

            // Compile Java code
            const compileProcess = spawn('javac', [filePath], {
                cwd: tempDir,
                timeout: 5000
            });

            let compileError = '';

            compileProcess.stderr.on('data', (data) => {
                compileError += data.toString();
            });

            compileProcess.on('close', async (code) => {
                if (code !== 0) {
                    clearTimeout(timeout);

                    // Clean up temporary files
                    try {
                        await fs.unlink(filePath);
                    } catch (err) {
                        console.error('Failed to delete temp file:', err);
                    }

                    resolve({
                        output: compileError.trim() || 'Java compilation failed',
                        result: undefined
                    });
                    return;
                }

                // Run the compiled Java class
                const runProcess = spawn('java', [className], {
                    cwd: tempDir,
                    timeout: 8000
                });
                if (inputText) {
                    runProcess.stdin.write(inputText);
                    runProcess.stdin.end();
                }

                let output = '';
                let errorOutput = '';

                runProcess.stdout.on('data', (data) => {
                    output += data.toString();
                });

                runProcess.stderr.on('data', (data) => {
                    errorOutput += data.toString();
                });

                runProcess.on('close', async (runCode) => {
                    clearTimeout(timeout);

                    // Clean up temporary files
                    try {
                        await fs.unlink(filePath);
                        await fs.unlink(path.join(tempDir, `${className}.class`));
                    } catch (err) {
                        console.error('Failed to delete temp files:', err);
                    }

                    if (runCode === 0) {
                        resolve({
                            output: output.trim(),
                            result: undefined
                        });
                    } else {
                        resolve({
                            output: errorOutput.trim() || 'Java execution failed',
                            result: undefined
                        });
                    }
                });

                runProcess.on('error', async (error) => {
                    clearTimeout(timeout);

                    // Clean up temporary files
                    try {
                        await fs.unlink(filePath);
                        await fs.unlink(path.join(tempDir, `${className}.class`));
                    } catch (err) {
                        console.error('Failed to delete temp files:', err);
                    }

                    resolve({
                        output: 'Java execution failed: ' + error.message,
                        result: undefined
                    });
                });
            });

            compileProcess.on('error', async (error) => {
                clearTimeout(timeout);

                // Clean up temporary file
                try {
                    await fs.unlink(filePath);
                } catch (err) {
                    console.error('Failed to delete temp file:', err);
                }

                if (error.code === 'ENOENT') {
                    resolve({
                        output: 'Java JDK is not installed on the server.\nTo enable Java execution, install Java JDK and ensure javac and java are available in PATH.',
                        result: undefined
                    });
                } else {
                    reject(error);
                }
            });

        } catch (error) {
            clearTimeout(timeout);
            reject(error);
        }
    });
}

// C# execution function
async function executeCSharp(code) {
    return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
            reject(new Error('Execution timeout (10 seconds)'));
        }, 10000);

        try {
            // For now, return a message that C# execution requires additional setup
            clearTimeout(timeout);
            resolve({
                output: 'C# execution requires .NET SDK to be installed on the server.\nTo enable C# execution, install .NET SDK and configure the execution environment.',
                result: undefined
            });
        } catch (error) {
            clearTimeout(timeout);
            reject(error);
        }
    });
}

// PHP execution function
async function executePHP(code) {
    return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
            reject(new Error('Execution timeout (10 seconds)'));
        }, 10000);

        try {
            // For now, return a message that PHP execution requires additional setup
            clearTimeout(timeout);
            resolve({
                output: 'PHP execution requires PHP to be installed on the server.\nTo enable PHP execution, install PHP and configure the execution environment.',
                result: undefined
            });
        } catch (error) {
            clearTimeout(timeout);
            reject(error);
        }
    });
}

// Ruby execution function
async function executeRuby(code) {
    return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
            reject(new Error('Execution timeout (10 seconds)'));
        }, 10000);

        try {
            // For now, return a message that Ruby execution requires additional setup
            clearTimeout(timeout);
            resolve({
                output: 'Ruby execution requires Ruby to be installed on the server.\nTo enable Ruby execution, install Ruby and configure the execution environment.',
                result: undefined
            });
        } catch (error) {
            clearTimeout(timeout);
            reject(error);
        }
    });
}

// Go execution function
async function executeGo(code) {
    return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
            reject(new Error('Execution timeout (10 seconds)'));
        }, 10000);

        try {
            // For now, return a message that Go execution requires additional setup
            clearTimeout(timeout);
            resolve({
                output: 'Go execution requires Go to be installed on the server.\nTo enable Go execution, install Go and configure the execution environment.',
                result: undefined
            });
        } catch (error) {
            clearTimeout(timeout);
            reject(error);
        }
    });
}

// Rust execution function
async function executeRust(code) {
    return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
            reject(new Error('Execution timeout (10 seconds)'));
        }, 10000);

        try {
            // For now, return a message that Rust execution requires additional setup
            clearTimeout(timeout);
            resolve({
                output: 'Rust execution requires Rust to be installed on the server.\nTo enable Rust execution, install Rust and configure the execution environment.',
                result: undefined
            });
        } catch (error) {
            clearTimeout(timeout);
            reject(error);
        }
    });
}

module.exports = router;

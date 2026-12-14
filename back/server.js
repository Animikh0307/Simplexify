const express = require('express');
const cors = require('cors');
const SimplexEngine = require('./solver'); 
const app = express();
app.use(cors());
app.use(express.json());
app.post('/api/solve', (req, res) => {
    const { obj, constraints, rhs, types, isMax } = req.body;

    if (!obj || !constraints || !rhs || !types) {
        return res.status(400).json({ status: 'Error', message: 'Missing structural parameters.' });
    }

    const engine = new SimplexEngine(obj, constraints, rhs, types, isMax);
    const evaluation = engine.solve();
    
    return res.json(evaluation);
});
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Optimization Engine streaming on port ${PORT}`));
const express = require('express');
const cors = require('cors');
require('dotenv').config(); // This will be read by Vercel's environment variables
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb'); 

const app = express();


const clientUrl = 'https://candid-macaron-cdb644.netlify.app';

app.use(cors({
    origin: clientUrl,
    
}));

app.use(express.json());


const uri = process.env.DB_URI; 
const client = new MongoClient(uri, {
    serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
    }
});

async function connectDB() {
    try {
        await client.connect();
        await client.db("admin").command({ ping: 1 });
        console.log("✅ Successfully connected to MongoDB Atlas!");
    } catch (err) {
        console.error("❌ MongoDB connection error:", err);
        
        throw err; 
    }
}


app.get('/', (req, res) => {
    res.send('PlateShare Server is running!');
});


app.post('/foods', async (req, res) => {
    try {
        await client.connect();
        const foodCollection = client.db('plateShareDB').collection('foods');

        const newFood = req.body;
        newFood.food_status = 'available'; 
        const result = await foodCollection.insertOne(newFood);
        res.send(result);
    } catch (err) {
        console.error("Error in /foods POST:", err);
        res.status(500).send({ message: "Error adding food", error: err.message });
    }
});

app.get('/foods', async (req, res) => {
    try {
        await client.connect();
        const foodCollection = client.db('plateShareDB').collection('foods');

        const { search, sort } = req.query;
        let query = { food_status: 'available' };
        if (search) {
            query.food_name = { $regex: search, $options: 'i' };
        }
        let sortOptions = {};
        if (sort === 'expiry_date') {
            sortOptions.expired_datetime = 1;
        }
        const cursor = foodCollection.find(query).sort(sortOptions);
        const result = await cursor.toArray();
        res.send(result);
    } catch (err) {
        console.error("Error in /foods GET:", err);
        res.status(500).send({ message: 'Error fetching foods', error: err.message });
    }
});

app.get('/featured-foods', async (req, res) => {
    try {
        await client.connect();
        const foodCollection = client.db('plateShareDB').collection('foods');

        const cursor = foodCollection
            .find({ food_status: 'available' })
            .sort({ food_quantity: -1 })
            .limit(6);
        const result = await cursor.toArray();
        res.send(result);
    } catch (err) {
        console.error("Error in /featured-foods GET:", err);
        res.status(500).send({ message: 'Error fetching featured foods', error: err.message });
    }
});

app.get('/food/:id', async (req, res) => {
    try {
        await client.connect();
        const foodCollection = client.db('plateShareDB').collection('foods');

        const id = req.params.id;
        const query = { _id: new ObjectId(id) };
        const result = await foodCollection.findOne(query);
        res.send(result);
    } catch (err) {
        console.error("Error in /food/:id GET:", err);
        res.status(500).send({ message: 'Error fetching single food', error: err.message });
    }
});

app.get('/my-foods/:email', async (req, res) => {
    try {
        await client.connect();
        const foodCollection = client.db('plateShareDB').collection('foods');

        const email = req.params.email;
        const query = { donator_email: email };
        const result = await foodCollection.find(query).toArray();
        res.send(result);
    } catch (err) {
        console.error("Error in /my-foods/:email GET:", err);
        res.status(500).send({ message: 'Error fetching user foods', error: err.message });
    }
});

app.put('/food/:id', async (req, res) => {
    try {
        await client.connect();
        const foodCollection = client.db('plateShareDB').collection('foods');

        const id = req.params.id;
        const filter = { _id: new ObjectId(id) };
        const options = { upsert: true };
        const updatedFood = req.body;
        const food = {
            $set: {
                food_name: updatedFood.food_name,
                food_image: updatedFood.food_image,
                food_quantity: updatedFood.food_quantity,
                pickup_location: updatedFood.pickup_location,
                expired_datetime: updatedFood.expired_datetime,
                additional_notes: updatedFood.additional_notes,
            }
        };
        const result = await foodCollection.updateOne(filter, food, options);
        res.send(result);
    } catch (err) {
        console.error("Error in /food/:id PUT:", err);
        res.status(500).send({ message: 'Error updating food', error: err.message });
    }
});

app.delete('/food/:id', async (req, res) => {
    try {
        await client.connect();
        const foodCollection = client.db('plateShareDB').collection('foods');

        const id = req.params.id;
        const query = { _id: new ObjectId(id) };
        const result = await foodCollection.deleteOne(query);
        res.send(result);
    } catch (err) {
        console.error("Error in /food/:id DELETE:", err);
        res.status(500).send({ message: 'Error deleting food', error: err.message });
    }
});


app.post('/requests', async (req, res) => {
    try {
        await client.connect();
        const foodCollection = client.db('plateShareDB').collection('foods');
        const requestCollection = client.db('plateShareDB').collection('requests');

        const requestData = req.body;
        const requestResult = await requestCollection.insertOne(requestData);

        const foodId = requestData.food_id;
        const filter = { _id: new ObjectId(foodId) };
        const updateDoc = {
            $set: { food_status: 'requested' },
        };
        await foodCollection.updateOne(filter, updateDoc);
        res.send(requestResult);
    } catch (err) {
        console.error("Error in /requests POST:", err);
        res.status(500).send({ message: 'Error creating request', error: err.message });
    }
});

app.get('/my-food-requests/:email', async (req, res) => {
    try {
        await client.connect();
        const requestCollection = client.db('plateShareDB').collection('requests');

        const email = req.params.email;
        const query = { requester_email: email };
        const result = await requestCollection.find(query).toArray();
        res.send(result);
    } catch (err) {
        console.error("Error in /my-food-requests/:email GET:", err);
        res.status(500).send({ message: 'Error fetching user requests', error: err.message });
    }
});

app.delete('/requests/:id', async (req, res) => {
    try {
        await client.connect();
        const foodCollection = client.db('plateShareDB').collection('foods');
        const requestCollection = client.db('plateShareDB').collection('requests');

        const id = req.params.id;
        const request = await requestCollection.findOne({ _id: new ObjectId(id) });
        if (!request) {
            return res.status(404).send({ message: "Request not found" });
        }
        const foodId = request.food_id;

        const query = { _id: new ObjectId(id) };
        const result = await requestCollection.deleteOne(query);

        const filter = { _id: new ObjectId(foodId) };
        const updateDoc = {
            $set: { food_status: 'available' },
        };
        await foodCollection.updateOne(filter, updateDoc);
        res.send(result);
    } catch (err) {
        console.error("Error in /requests/:id DELETE:", err);
        res.status(500).send({ message: 'Error deleting request', error: err.message });
    }
});

app.patch('/food/deliver/:id', async (req, res) => {
    try {
        await client.connect();
        const foodCollection = client.db('plateShareDB').collection('foods');
        const requestCollection = client.db('plateShareDB').collection('requests');

        const id = req.params.id; // This is the FOOD id

        const foodFilter = { _id: new ObjectId(id) };
        const foodUpdate = {
            $set: { food_status: 'delivered' },
        };
        await foodCollection.updateOne(foodFilter, foodUpdate);

        const requestFilter = { food_id: id };
        const requestUpdate = {
            $set: { status: 'delivered' },
        };
        // Use updateOne, as there should only be one request per food
        await requestCollection.updateOne(requestFilter, requestUpdate);
        res.send({ message: 'Food marked as delivered' });
    } catch (err) {
        console.error("Error in /food/deliver/:id PATCH:", err);
        res.status(500).send({ message: 'Error delivering food', error: err.message });
    }
});

module.exports = app;
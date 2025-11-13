

const express = require('express');
const cors = require('cors');
require('dotenv').config();
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb'); 

const app = express();
const port = process.env.PORT || 5001;


app.use(cors());
app.use(express.json());


const uri = process.env.DB_URI;

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});

async function run() {
  try {
    await client.connect();
    await client.db("admin").command({ ping: 1 });
    console.log("✅ Successfully connected to MongoDB Atlas!");

    const foodCollection = client.db('plateShareDB').collection('foods');
    const requestCollection = client.db('plateShareDB').collection('requests'); 
   
    app.post('/foods', async (req, res) => {
      const newFood = req.body;
      newFood.food_status = 'available'; 
      const result = await foodCollection.insertOne(newFood);
      res.send(result);
    });

    app.get('/foods', async (req, res) => {
 
      try {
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
      } catch (error) {
        res.status(500).send({ message: 'Error fetching foods', error });
      }
    });

   
    app.get('/featured-foods', async (req, res) => {
  
      try {
        const cursor = foodCollection
          .find({ food_status: 'available' })
          .sort({ food_quantity: -1 })
          .limit(6);
        const result = await cursor.toArray();
        res.send(result);
      } catch (error) {
        res.status(500).send({ message: 'Error fetching featured foods', error });
      }
    });

   
    app.get('/food/:id', async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await foodCollection.findOne(query);
      res.send(result);
    });

    
    app.get('/my-foods/:email', async (req, res) => {
      const email = req.params.email;
      const query = { donator_email: email };
      const result = await foodCollection.find(query).toArray();
      res.send(result);
    });

  
    app.put('/food/:id', async (req, res) => {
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
    });

    app.delete('/food/:id', async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await foodCollection.deleteOne(query);
      res.send(result);
    });


    app.post('/requests', async (req, res) => {
      const requestData = req.body;

      
      const requestResult = await requestCollection.insertOne(requestData);

   
      const foodId = requestData.food_id;
      const filter = { _id: new ObjectId(foodId) };
      const updateDoc = {
        $set: {
          food_status: 'requested',
        },
      };
      await foodCollection.updateOne(filter, updateDoc);

      res.send(requestResult);
    });

    app.get('/my-food-requests/:email', async (req, res) => {
      const email = req.params.email;
      const query = { requester_email: email };
      const result = await requestCollection.find(query).toArray();
      res.send(result);
    });

    app.delete('/requests/:id', async (req, res) => {
      const id = req.params.id

    
      const request = await requestCollection.findOne({ _id: new ObjectId(id) });
      const foodId = request.food_id;

      const query = { _id: new ObjectId(id) };
      const result = await requestCollection.deleteOne(query);

      
      const filter = { _id: new ObjectId(foodId) };
      const updateDoc = {
        $set: {
          food_status: 'available',
        },
      };
      await foodCollection.updateOne(filter, updateDoc);

      res.send(result);
    });

 
    app.patch('/food/deliver/:id', async (req, res) => {
      const id = req.params.id; // This is the FOOD id

      
      const foodFilter = { _id: new ObjectId(id) };
      const foodUpdate = {
        $set: {
          food_status: 'delivered',
        },
      };
      await foodCollection.updateOne(foodFilter, foodUpdate);

      
      const requestFilter = { food_id: id };
      const requestUpdate = {
        $set: {
          status: 'delivered',
        },
      };

      await requestCollection.updateOne(requestFilter, requestUpdate);

      res.send({ message: 'Food marked as delivered' });
    });

    app.get('/', (req, res) => {
      res.send('PlateShare Server is running!');
    });

    // Start the server
    app.listen(port, () => {
      console.log(`🚀 PlateShare server is running on port: ${port}`);
    });

  } catch (err) {
    console.error("❌ MongoDB connection error:", err);
  }
}

run();

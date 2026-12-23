# Week 7 Submission: Career Coaching Chatbot

**Name:** Shiyao Liu

## Links

- **Live app (Vercel):** https://career-coach-chatbot-alpha.vercel.app/
- **GitHub repo:** https://github.com/ShiyaoLiu641/AI-DEVELOPMENT-RESIDENCY-WEEK-7-CAREER-COACHING-CHATBOT

## Documents

- [README](README.md): what the app does, how it works, and how to run it
- [Processed O*NET dataset](data/processed/): the data the chatbot answers from (JSON, one file per table)
- [Database setup](supabase/): table schema, search functions and access rules
- [Data loading script](scripts/load-onet.mjs): turns the raw O*NET files into the dataset

## What I Did

What I did is that I dog-fed (Corrected by Claude: "dog-fed" is not a common phrase; "fed" or "gave" fits what I meant) Claude with requirements, but I didn't give the MD file from previous weeks because I realized that Claude can read my previous threads. It's already familiar with the requirements of how it should guide me step by step, with explanation in Chinese, for me to understand, for me to read the instructions, and understand more quickly. What I did, as Claude explained, is four layers:

1. I just downloaded the text (Corrected by Claude: the O*NET data came as CSV files, which are tables, not plain text) from O*net, then also built the framework (Corrected by Claude: the database tables and search functions in Supabase) and the text, which is like a book of all the knowledge.
2. I "borrowed a brain" via OpenRouter.
3. And the third step is to build an interface which is more user-friendly and has a chat box. It has the quotation of where the source is from.
4. And the last step is to deploy to Vercel.

I think with Claude's guidance, doing homework is more like reading an instruction, and I just put together the furniture, so it was pretty easy to do it. However, I find it a little frustrating that I keep forgetting to change directory. Whether I should put the code into the terminal or VS Code, I feel there are a lot of steps. If you ask me to do that again, I probably just forget.

## What I Learned

This is the first time I used OpenRouter, and I think on the hero page, the visual was very interesting. It used an analogy of a solar system, where OpenRouter is the sun in the center, and there are a lot of planets orbiting around the sun based on popularity. For example, the first layer is ChatGPT from OpenAI and Claude from Anthropic, and the second belt includes ByteDance, a seed dance (Corrected by Claude: "Seed", the name of ByteDance's AI models) from ByteDance, and DeepSeek.

It was very interesting for me to realize what Morgan demonstrated to us in week 7. It makes me understand more about how we just borrowed the "brain" from AI companies, and OpenRouter is like an agent that matches the best model to the request (Corrected by Claude: in my app, I choose the model myself, Claude Haiku 5.5, and OpenRouter passes each request to that model. OpenRouter is one gateway that connects to many AI companies' models). I also had a better understanding of what a closed RAG means. Closed means it only refers to the resources that I uploaded, and the R means retrieve, and when the user has a question, it actually goes to retrieve the knowledge. The A means augmented. That means with AI, it just makes the answer more accurate and easier to digest (Corrected by Claude: "augmented" means the records found in the retrieve step are added to the user's question before it goes to the AI, so the AI answers from those records instead of from memory). The G means generate. That means it will generate the answer and provide the answer to the users.

Also, I feel that for my next assignment, to build the chat box (Corrected by Claude: "chatbot", a program you talk to; a "chat box" is only the text input area) for my park and revisit app, I will ask Claude to do things for me instead of doing things step by step. This is because now I already figure out that, basically, it's just very similar to, I think, week 3's or week 4's homework: you just open a new branch, and you do some adjustment or create something new, a new file, and then you push it to GitHub. And then, on GitHub, you compare and merge, and after that, you go back to the local terminal to pull the new file. I now know that it's better to push it to GitHub because it's on the web, and everybody can see the new change. It's easier for teamwork instead of merging the change in the local terminal.

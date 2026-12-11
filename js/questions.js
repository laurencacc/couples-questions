// The question bank.
// Each day, both partners get the same question.
// You answer it for yourself, then guess what your partner said.
//
// Rules for adding questions:
// - No personal info (addresses, birthdays, passwords, full names, etc.)
// - Skip first-date basics like "favorite color"
// - Short answers work best, so the guess can be checked
// - Never change or reuse an id once it's live. Just add new ones at the end.

export const QUESTIONS = [
  // Little things
  { id: "q001", theme: "Little things", text: "What small thing instantly makes your day better?" },
  { id: "q002", theme: "Little things", text: "What's a chore you secretly don't mind doing?" },
  { id: "q003", theme: "Little things", text: "What sound relaxes you the most?" },
  { id: "q004", theme: "Little things", text: "What smell takes you right back to being a kid?" },
  { id: "q005", theme: "Little things", text: "What's the first thing you do when you get home?" },
  { id: "q006", theme: "Little things", text: "What snack do you reach for when you're stressed?" },
  { id: "q007", theme: "Little things", text: "What tiny thing annoys you way more than it should?" },
  { id: "q008", theme: "Little things", text: "What do you watch when you're home sick?" },
  { id: "q009", theme: "Little things", text: "What's something you always have in your bag or pockets?" },
  { id: "q010", theme: "Little things", text: "What kind of weather puts you in the best mood?" },
  { id: "q011", theme: "Little things", text: "What word or phrase do you say way too often?" },
  { id: "q012", theme: "Little things", text: "What do you do when you can't fall asleep?" },
  { id: "q013", theme: "Little things", text: "What's the best compliment someone could give you?" },
  { id: "q014", theme: "Little things", text: "What food could you eat every week and never get tired of?" },
  { id: "q015", theme: "Little things", text: "What's your ideal way to spend a rainy afternoon?" },

  // Growing up
  { id: "q016", theme: "Growing up", text: "At age 8, what did you want to be when you grew up?" },
  { id: "q017", theme: "Growing up", text: "What was your favorite thing to do on summer break as a kid?" },
  { id: "q018", theme: "Growing up", text: "What rule from your childhood home seems funny now?" },
  { id: "q019", theme: "Growing up", text: "Which school subject did you dread the most?" },
  { id: "q020", theme: "Growing up", text: "What toy or game were you obsessed with as a kid?" },
  { id: "q021", theme: "Growing up", text: "What did you get in trouble for most as a kid?" },
  { id: "q022", theme: "Growing up", text: "What family tradition would you like to keep going?" },
  { id: "q023", theme: "Growing up", text: "What's a piece of advice from an older relative that stuck with you?" },
  { id: "q024", theme: "Growing up", text: "What was the first thing you bought with your own money?" },
  { id: "q025", theme: "Growing up", text: "What scared you as a kid that seems silly now?" },
  { id: "q026", theme: "Growing up", text: "Which cartoon or kids' show do you remember best?" },
  { id: "q027", theme: "Growing up", text: "Where was your favorite place to hide or hang out as a kid?" },
  { id: "q028", theme: "Growing up", text: "What's the most memorable trip you took growing up?" },

  // What if
  { id: "q029", theme: "What if", text: "You get a Saturday with zero plans or chores. How do you spend it?" },
  { id: "q030", theme: "What if", text: "If you could instantly master one skill, what would it be?" },
  { id: "q031", theme: "What if", text: "If you could live in any decade, which one would you pick?" },
  { id: "q032", theme: "What if", text: "If you opened a small shop, what would it sell?" },
  { id: "q033", theme: "What if", text: "If you had to eat one type of cuisine for a year, which would it be?" },
  { id: "q034", theme: "What if", text: "Which historical figure would you most want to have dinner with?" },
  { id: "q035", theme: "What if", text: "You get a surprise $10,000. What's the first thing you spend some of it on?" },
  { id: "q036", theme: "What if", text: "If you could be any animal for a day, which one?" },
  { id: "q037", theme: "What if", text: "If you became famous, what would it most likely be for?" },
  { id: "q038", theme: "What if", text: "If you had to teach a class on anything, what would it be?" },
  { id: "q039", theme: "What if", text: "If every day had one extra hour, what would you use it for?" },
  { id: "q040", theme: "What if", text: "If you were a kitchen appliance, which one would you be?" },
  { id: "q041", theme: "What if", text: "If you could live anywhere in the world for a year, where?" },
  { id: "q042", theme: "What if", text: "Stranded on an island, you get one item. What is it?" },
  { id: "q043", theme: "What if", text: "If you could un-invent one thing, what would it be?" },
  { id: "q044", theme: "What if", text: "If your life had a theme song, what genre would it be?" },
  { id: "q045", theme: "What if", text: "If you could be great at one sport overnight, which one?" },

  // Dreams
  { id: "q046", theme: "Dreams", text: "What's something you want to learn in the next year?" },
  { id: "q047", theme: "Dreams", text: "What place do you most want to visit someday?" },
  { id: "q048", theme: "Dreams", text: "What would your dream job be if pay didn't matter?" },
  { id: "q049", theme: "Dreams", text: "What's something you'd like to be known for?" },
  { id: "q050", theme: "Dreams", text: "What skill did you give up on but still wish you had?" },
  { id: "q051", theme: "Dreams", text: "What's one must-have feature of your dream home?" },
  { id: "q052", theme: "Dreams", text: "What's on your bucket list that might surprise people?" },
  { id: "q053", theme: "Dreams", text: "What would you do with a year off from work or school?" },
  { id: "q054", theme: "Dreams", text: "What hobby would you pick up if you had more free time?" },
  { id: "q055", theme: "Dreams", text: "What project would you love to start someday?" },

  // Habits
  { id: "q056", theme: "Habits", text: "How do you make a really hard decision?" },
  { id: "q057", theme: "Habits", text: "What do you do to recharge after a long week?" },
  { id: "q058", theme: "Habits", text: "How do you usually celebrate a win?" },
  { id: "q059", theme: "Habits", text: "Which app would be hardest for you to give up?" },
  { id: "q060", theme: "Habits", text: "What's your go-to excuse to get out of plans?" },
  { id: "q061", theme: "Habits", text: "What's your usual coffee or tea order (or neither)?" },
  { id: "q062", theme: "Habits", text: "What do you do while waiting in line?" },
  { id: "q063", theme: "Habits", text: "Honestly, how long does it take you to answer a text?" },
  { id: "q064", theme: "Habits", text: "How do you pack for a trip: last minute, with a list, or way too much?" },
  { id: "q065", theme: "Habits", text: "What's something you always buy the fancy version of?" },
  { id: "q066", theme: "Habits", text: "What's something you always buy the cheapest version of?" },
  { id: "q067", theme: "Habits", text: "What's your strategy at a buffet?" },
  { id: "q068", theme: "Habits", text: "Are you a morning person, a night owl, or neither?" },

  // Under pressure
  { id: "q069", theme: "Under pressure", text: "What do you do when you're nervous?" },
  { id: "q070", theme: "Under pressure", text: "What's your first reaction when something goes wrong?" },
  { id: "q071", theme: "Under pressure", text: "What's the bravest thing you've done in the last few years?" },
  { id: "q072", theme: "Under pressure", text: "What helps you calm down when you're upset?" },
  { id: "q073", theme: "Under pressure", text: "What's a fear you'd like to get over?" },
  { id: "q074", theme: "Under pressure", text: "When you're sick, do you want company or to be left alone?" },
  { id: "q075", theme: "Under pressure", text: "What's a mistake you learned a lot from?" },
  { id: "q076", theme: "Under pressure", text: "In a fire, after people and pets, what's the first thing you grab?" },
  { id: "q077", theme: "Under pressure", text: "After a bad day, how do you like to be comforted?" },

  // Taste
  { id: "q078", theme: "Taste", text: "What song do you play to hype yourself up?" },
  { id: "q079", theme: "Taste", text: "What movie could you rewatch forever?" },
  { id: "q080", theme: "Taste", text: "What book, show, or podcast would you recommend to everyone?" },
  { id: "q081", theme: "Taste", text: "What's an unpopular food opinion you hold?" },
  { id: "q082", theme: "Taste", text: "What trend have you never understood?" },
  { id: "q083", theme: "Taste", text: "Which holiday do you look forward to most?" },
  { id: "q084", theme: "Taste", text: "What smell can you not stand?" },
  { id: "q085", theme: "Taste", text: "What kind of art would you hang in your living room?" },
  { id: "q086", theme: "Taste", text: "What's the best meal you've ever had?" },
  { id: "q087", theme: "Taste", text: "What's your guilty-pleasure song or show?" },
  { id: "q088", theme: "Taste", text: "What dessert can you never say no to?" },
  { id: "q089", theme: "Taste", text: "What hobby looks fun to you, but you'd never actually try it?" },

  // Big picture
  { id: "q090", theme: "Big picture", text: "What's one thing you'd never compromise on?" },
  { id: "q091", theme: "Big picture", text: "What quality do you admire most in other people?" },
  { id: "q092", theme: "Big picture", text: "What's something you think everyone should know how to do?" },
  { id: "q093", theme: "Big picture", text: "What makes you feel most proud of yourself?" },
  { id: "q094", theme: "Big picture", text: "What's something you think is overrated?" },
  { id: "q095", theme: "Big picture", text: "What's something you think is underrated?" },
  { id: "q096", theme: "Big picture", text: "What's the best advice you've ever gotten?" },
  { id: "q097", theme: "Big picture", text: "What does your perfect weekend look like?" },
  { id: "q098", theme: "Big picture", text: "What's something you've changed your mind about as you got older?" },
  { id: "q099", theme: "Big picture", text: "What always makes you laugh, no matter what?" },
  { id: "q100", theme: "Big picture", text: "What would make you feel successful five years from now?" },
  { id: "q101", theme: "Big picture", text: "What's a small kindness from a stranger you still remember?" },

  // Us
  { id: "q102", theme: "Us", text: "What was your first impression of your partner?" },
  { id: "q103", theme: "Us", text: "What's your favorite memory of the two of you so far?" },
  { id: "q104", theme: "Us", text: "What date idea have you been wanting to try together?" },
  { id: "q105", theme: "Us", text: "What habit of your partner's do you secretly find cute?" },
  { id: "q106", theme: "Us", text: "What song reminds you of your partner?" },
  { id: "q107", theme: "Us", text: "What does your partner do that makes you feel most loved?" },
  { id: "q108", theme: "Us", text: "When did you first realize you really liked your partner?" },
  { id: "q109", theme: "Us", text: "What trip would you love to take together?" },
  { id: "q110", theme: "Us", text: "What's the funniest moment you two have shared?" },
  { id: "q111", theme: "Us", text: "What's one thing you want to do together this year?" },
  { id: "q112", theme: "Us", text: "What meal would you love to cook together?" },
  { id: "q113", theme: "Us", text: "What's your favorite inside joke between you two?" },
  { id: "q114", theme: "Us", text: "What tradition would you like to start as a couple?" },
  { id: "q115", theme: "Us", text: "What's something you'd like to learn from your partner?" },
  { id: "q116", theme: "Us", text: "What movie title best describes your relationship?" },
  { id: "q117", theme: "Us", text: "What's your idea of a perfect lazy day together?" },

  // Just for fun
  { id: "q118", theme: "Just for fun", text: "If you were a ghost, what would you haunt?" },
  { id: "q119", theme: "Just for fun", text: "What fictional world would you want to live in?" },
  { id: "q120", theme: "Just for fun", text: "What would your signature dish be on a cooking show?" },
  { id: "q121", theme: "Just for fun", text: "What would your autobiography be called?" },
  { id: "q122", theme: "Just for fun", text: "Which emoji sums you up?" },
  { id: "q123", theme: "Just for fun", text: "What would you name a boat?" },
  { id: "q124", theme: "Just for fun", text: "What job would you be hilariously bad at?" },
  { id: "q125", theme: "Just for fun", text: "What's your role in a zombie apocalypse?" },
  { id: "q126", theme: "Just for fun", text: "What's a made-up rule you live by anyway?" },
  { id: "q127", theme: "Just for fun", text: "What would you be the world champion of, with no practice?" },
  { id: "q128", theme: "Just for fun", text: "If you had a warning label, what would it say?" },
];

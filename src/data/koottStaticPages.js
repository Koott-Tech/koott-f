/**
 * Content pages ported from koott.in — the city landing pages plus the standalone
 * pages (/business, /selfhelp, /partnership-clinic and the rest).
 *
 * Each entry is the page's own copy: heading, intro, then its sections. They are
 * rendered by StaticPageTemplate and resolved by the top-level [conditionSlug]
 * route, which checks the CMS for a condition page first and falls back here.
 *
 * Generated from the live site — regenerate rather than hand-editing the copy.
 *
 * The pages of story 8.2 hold ServicePage's own blocks, in live's order, and may say `eyebrow`,
 * `lines`, `actions`, `seo.canonical` and `seo.noindex` (lib/servicePage/adapters simplePageOf).
 * On live their WhatsApp buttons open koott.in's WhatsApp; here whatsappUrl(), as everywhere.
 */

import { SUPPORT_PHONE, whatsappUrl } from '@/lib/contact';

export const KOOTT_STATIC_PAGES = {
  "selfhelp": {
    "slug": "selfhelp",
    "group": "MISSING",
    "title": "Selfguide to Therapy Get help from Malayali Counsellor",
    "intro": "You need to be happy than being just okay, bring the moreness of you",
    "seo": {
      "title": "Self-Help | Get Help from the Best Malayali Counsellors | Koott",
      "description": "Find SELF-HELP and expert support with our therapy guide. Connect with top Malayali counsellors for better mental health today!",
      "image": "https://static.wixstatic.com/media/624142_ea15ab4e7437403e9f749c71a2bc90a7%7Emv2.png"
    },
    "sections": [
      {
        "heading": "",
        "paras": [
          "Psychological help can help you to bring the best of you, Bring it ON!"
        ],
        "cards": []
      },
      {
        "heading": "Choose a topic that you would like to work on!",
        "paras": [],
        "cards": []
      },
      {
        "heading": "WHAT PEOPLE SAY",
        "paras": [
          "“I took the therapy session for enhancing my confidence, and it was beneficial. Before the session, I usually have a fear to make decisions regarding work and I was too afraid to improvise the task even if I have better ideas than my colleagues. But the therapy was really helpful to outgrow me into a more confident version” Thank you!"
        ],
        "cards": []
      }
    ]
  },
  "business": {
    "slug": "business",
    "group": "MISSING",
    "title": "Koott for Business",
    "intro": "We're here to revolutionize mental health support and employee wellness. Our proven modern solutions prioritize your team's well-being, productivity, and growth. Join us in building a culture where every voice matters. Request a demo now and let's make a positive impact together!",
    "seo": {
      "title": "Koott for Business | Therapy for Employees | Psychometric Assessments",
      "description": "Improve the potential of your business with Koott's range of services. We offer customized therapy for employees and insightful psychometric assessments to enhance well-being and productivity in the workplace",
      "image": "https://static.wixstatic.com/media/624142_ea15ab4e7437403e9f749c71a2bc90a7%7Emv2.png"
    },
    "sections": [
      {
        "heading": "",
        "paras": [
          "Making Your Team More Productive: How Koott Can Help",
          "Since the pandemic, 81% of workplaces have increased their focus on employee mental health.",
          "One-on-one sessions with culturally relevant psychologists",
          "Access personalized one-on-one sessions with culturally competent therapists who understand your unique needs and experiences, promoting inclusivity and effective mental health support.",
          "Workshops tailor-made for your organization",
          "Supercharge your workplace with our custom workshops! Crafted to fit your organization's specific needs, our tailored sessions boost team well-being, productivity, and unity. Elevate your workforce with bespoke training designed just for you.",
          "Customized Plans for your employees and their families",
          "Elevate your company's support for employees and their families with our bespoke customized plans. Enhance well-being and satisfaction across your organization with personalized mental health solutions which ensures everyone’s unique needs are met.",
          "Wellness Strategies for your organization",
          "Cultivate a thriving and harmonious workplace with our expertly designed wellness strategies for organizations. We'll tailor solutions to boost employee well-being, engagement, and productivity. Invest in your team's health and watch your company's success flourish.",
          "Why Mental Health is so Important for Organizations",
          "Employee mental health is critical. With 84% experiencing challenges in the past year, as per the World Health Organization, prioritizing mental well-being boosts morale, productivity, and retention while reducing costs.",
          "Mental health conditions cost the global economy US$ 1 trillion each year predominantly from reduced productivity.",
          "One in six (14.7%) Individuals Experience mental health issues at their workplace",
          "Employees who experience well-being are three times more likely to stay with their employer and three times more likely to recommend their employer to others.",
          "Psychometric Assessments for Companies",
          "✅ Understand how your employees feel about your organization and their roles.",
          "✅ Use scientifically backed research to help employees and teams find strategies to overcome workplace challenges.",
          "✅ Identify training and development needs for your HR department.",
          "✅ Pinpoint obstacles and challenges that might be affecting productivity, like ergonomic issues or stressors.",
          "✅ Evaluate the performance of individuals and teams.",
          "✅ Visualize the growth of your organization with a flowchart.",
          "Koott can help your organisation get on track to promote mental health for a better working environment.",
          "ONE-ON-ONE PERSONALIZED COACHING",
          "Accelerate your personal and professional growth with the expert guidance of a Koott Coach."
        ],
        "cards": []
      }
    ]
  },
  "psychotherapy": {
    "slug": "psychotherapy",
    "group": "MISSING",
    "title": "You can be better.",
    "intro": "The situation is a little unfair, but it can be okay with a little more care.",
    "seo": {
      "title": "PSYCHOTHERAPY | Koott",
      "description": "Get expert Psychotherapy with a Malayali Psychologist who understands your culture. Improve your mental well-being and find the support you need today!",
      "image": "https://static.wixstatic.com/media/624142_ea15ab4e7437403e9f749c71a2bc90a7%7Emv2.png"
    },
    "sections": [
      {
        "heading": "Why do you need to improve ?",
        "blocks": [
          {
            "kind": "p",
            "text": "Your inner self troubles you to be weird and expert care only can make balancing to normal life"
          }
        ]
      },
      {
        "heading": "How 'koott' helps in improving",
        "blocks": [
          {
            "kind": "p",
            "text": "Psychotherapy and behavioral therapy improves your mental health and balance out your troubles."
          }
        ]
      },
      {
        "heading": "Choose the right one for you.",
        "blocks": [
          {
            "kind": "darkList",
            "title": "SELF",
            "intro": "Manage yourself to grow better",
            "items": [
              {
                "body": "Anger management"
              },
              {
                "body": "Inferiority complex"
              },
              {
                "body": "Phobias"
              },
              {
                "body": "Mood disorders"
              },
              {
                "body": "Eating disorder"
              },
              {
                "body": "Personality disorders"
              }
            ]
          },
          {
            "kind": "link",
            "label": "Book",
            "href": "/",
            "tone": "dark"
          },
          {
            "kind": "darkList",
            "title": "GRIEF AND LOSS",
            "intro": "Learn to let it go",
            "items": [
              {
                "body": "Loss of loved one"
              },
              {
                "body": "Guilt"
              },
              {
                "body": "Depression"
              },
              {
                "body": "Breakup"
              },
              {
                "body": "Postpartum depression"
              },
              {
                "body": "Suicidal tendencies"
              }
            ]
          },
          {
            "kind": "link",
            "label": "Button",
            "href": "/",
            "tone": "dark"
          },
          {
            "kind": "darkList",
            "title": "CHILDREN",
            "intro": "Help your little one to be better",
            "items": [
              {
                "body": "No friends with peers"
              },
              {
                "body": "Learning disability"
              },
              {
                "body": "Destructive behavior"
              },
              {
                "body": "Hyperactivity (ADHD)"
              },
              {
                "body": "Aggressiveness of child"
              },
              {
                "body": "Obedience"
              }
            ]
          },
          {
            "kind": "link",
            "label": "Button",
            "href": "/",
            "tone": "dark"
          },
          {
            "kind": "darkList",
            "title": "FAMILY",
            "intro": "Build your home with love, warmth",
            "items": [
              {
                "body": "Suspicious partner"
              },
              {
                "body": "Abusive partner"
              },
              {
                "body": "Domestic violence"
              },
              {
                "body": "Adjustment problems"
              },
              {
                "body": "Paranoia"
              },
              {
                "body": "Abusive parenting"
              }
            ]
          },
          {
            "kind": "link",
            "label": "Book",
            "href": "/",
            "tone": "dark"
          },
          {
            "kind": "darkList",
            "title": "SEXUAL PROBLEMS",
            "intro": "Realize - Identify - Take care",
            "items": [
              {
                "body": "Identity crisis"
              },
              {
                "body": "Pornography"
              },
              {
                "body": "Sexual dissatisfaction"
              },
              {
                "body": "Sexual tiredness"
              },
              {
                "body": "Aversion towards partner"
              },
              {
                "body": "LGBTQ"
              }
            ]
          },
          {
            "kind": "link",
            "label": "Button",
            "href": "/",
            "tone": "dark"
          },
          {
            "kind": "darkList",
            "title": "STRESS AND ANXIETY",
            "intro": "Cultivate healthy and peaceful life",
            "items": [
              {
                "body": "Disturbed sleep"
              },
              {
                "body": "Financial stress"
              },
              {
                "body": "Exam fear"
              },
              {
                "body": "Social anxiety"
              },
              {
                "body": "Stage fear"
              },
              {
                "body": "Panic attacks"
              }
            ]
          },
          {
            "kind": "link",
            "label": "Button",
            "href": "/",
            "tone": "dark"
          }
        ]
      },
      {
        "heading": "How does it work ?",
        "blocks": [
          {
            "kind": "darkList",
            "items": [
              {
                "title": "Register or Contact us.",
                "body": "Fill the form, You could also use a nick-name"
              },
              {
                "title": "We will contact you.",
                "body": "Let it be a WhatsApp, Phone call, or Email."
              },
              {
                "title": "Start Therapy.",
                "body": "At your comfortable schedule and space"
              }
            ]
          },
          {
            "kind": "link",
            "label": "Book Now",
            "href": "/",
            "tone": "dark"
          }
        ]
      },
      {
        "heading": "WHAT PEOPLE SAY",
        "blocks": [
          {
            "kind": "p",
            "text": "We were madly in love with each other. He was very protective before our marriage too. After our marriage whenever I go somewhere he always accompanies me and I thought of it as his romantic side. I could sense the problem when he started asking suspicious questions about my workplace. I knew he loves me a lot and it is a part of his personality. So I made him attend the psychological session and it was a great help."
          },
          {
            "kind": "p",
            "text": "Now we are slowly growing into healthy couples"
          }
        ]
      }
    ]
  },
  "partnership-clinic": {
    "slug": "partnership-clinic",
    "group": "MISSING",
    "title": "Koott for Business",
    "intro": "“Let’s take care of our mothers at their most vulnerable time",
    "seo": {
      "title": "Koott for Business | Therapy for Mother | Psychometric Assessments",
      "description": "Partner with Koott to offer holistic maternal care. We provide specialized mental health support during pregnancy and postpartum, helping clinics upgrade services and empower mothers with expert counseling, workshops, and personality assessments.",
      "image": "https://static.wixstatic.com/media/624142_ea15ab4e7437403e9f749c71a2bc90a7%7Emv2.png"
    },
    "sections": [
      {
        "heading": "",
        "paras": [
          "A Holistic Approach to Maternal Wellness",
          "At your clinic, mothers receive the best medical care. But pregnancy and postpartum are not just physical experiences—they are deeply emotional journeys.",
          "Koott provides specialized mental health support for mothers, working alongside your clinic to ensure they feel heard, understood, and empowered.",
          "Let’s collaborate for comprehensive maternity care!",
          "Why Maternity Clinics Need Specialized Mental Health Support",
          "While gynecologists provide invaluable emotional guidance, some mothers need deeper psychological support before and after childbirth.",
          "How Koott partnership benefits mothers!",
          "We’re a dedicated counselling platform which provides personalized support, reducing emotional distress and ensuring a smoother transition into motherhood.",
          "A personality test by a clinical psychologist, followed by a session guiding parenting and future life, covering parenting style, psychometric analysis, and cognitive functioning.",
          "Through one-on-one sessions and workshops, we build a strong bond with mothers, ensuring they can always reach out whenever they need support.",
          "Free access to monthly workshops on topics such as;",
          "How Koott partnership benefits clinics!",
          "A partnership that helps you provide the best care for your clients with top psychologists and psychiatrists from Kerala’s No.1 mental health platform.",
          "Personality Assessments at Just ₹1499!",
          "A personality assessment costs ₹2500-₹3000 with a Clinical Psychologist, but as a partner, you get it for just ₹1499. Add it to your package or offer it as a top-up for clients.",
          "Now you can confidently say that psychiatrist, clinical, and consultant psychologists are just a click away for your clients.",
          "Our workshop, priced at INR 499, is free for your partnered clients. It keeps your community engaged with you, whether during ante/postpartum or beyond. A connected client is your best referral partner.",
          "Partnering with Koott is not just about care",
          "it’s a strategic business opportunity for your clinic!",
          "Increase visibility with a backlink (SEO) to attract 20,000 visitors in month. Feature your clinic on Koott’s website and gain recognition as a trusted maternal care provider.",
          "We offer a win-win collaboration to enhance maternal care. For every client you refer, you’ll receive a 10% commission or a 10% discount on each session.",
          "We closely work with clients and are seeing growing demand for yoga studios and wellness clinics.",
          "Your name will be spread through us.",
          "ONE-ON-ONE PERSONALIZED COACHING",
          "Grow with care, just like you raise your family.",
          "Get personal and professional guidance from a Koott Coach—designed for mothers who are ready to invest in themselves too."
        ],
        "cards": []
      }
    ]
  },
  "psychology-internships": {
    "slug": "psychology-internships",
    "group": "MISSING",
    "title": "Join Koott Psychology Internship Batch 2025",
    "intro": "Not your typical internship — this one’s made for you.",
    "seo": {
      "title": "Psychology Internship in Kerala | Koott Mental Health",
      "description": "Join Koott’s hands-on psychology internship. Learn real therapy skills, explore case studies, and grow with expert guidance. Apply now to begin your journey.",
      "image": "https://static.wixstatic.com/media/624142_47a89649c9cc46af90f9ca2937120e89~mv2.jpg"
    },
    "sections": [
      {
        "heading": "Join Koott Psychology Internship Batch 2025",
        "paras": [
          "Learn by doing, grow with guidance, and make psychology come alive — beyond the textbook."
        ],
        "cards": []
      },
      {
        "heading": "",
        "paras": [
          "We’re not building robots — we’re shaping the compassionate professionals society truly needs. With us, you’ll explore psychology the way it should be: hands-on, heart-first, and human."
        ],
        "cards": [
          {
            "title": "Our Mission",
            "body": "Koott is here to bring a better world in the lens of mental health, providing sessions and actively participating in the community is just not enough. If we have to make a bigger change, there should be more trained humans. More Human Psychologists. So all of us sat together to build an internship that we all wanted when we started our careers. So we created an internship the way students wanted — not just academics, but actual learning.",
            "items": []
          }
        ]
      },
      {
        "heading": "",
        "paras": [
          "Therapeutic Skills (Counselling & Clinical)",
          "Case History Taking & Psychological Formulation",
          "Understanding Mental Health Disorders through roleplays",
          "Know the Essentials of Psychiatry & Psychology",
          "Intern-led webinars and debates"
        ],
        "cards": [
          {
            "title": "What you will learn.",
            "body": "An internship where you can be you. An experience you'll love. That's what we've created.",
            "items": []
          }
        ]
      },
      {
        "heading": "",
        "paras": [
          "Dive in and discover! We'll start with immersive workshops, fun team challenges, and mastering the essential tools of our trade. This is your playground for learning and asking questions.",
          "Time to make your mark. You'll take charge of real projects, collaborate on high-impact campaigns , and bring your boldest ideas from the whiteboard to the real world. Let's get building!",
          "Step up and shine. In your final month, you'll guide your own initiatives, mentor newcomers, and present your signature work to the entire team. Graduate with your certificate, and the very best might earn a spot on team Koott"
        ],
        "cards": [
          {
            "title": "3 Months Breakdown",
            "body": "Month 1: The Foundation Phase",
            "items": []
          }
        ]
      },
      {
        "heading": "",
        "paras": [
          "At the end of your 3-month journey, you'll receive an official certificate that validates your experience, effort, and skills- a valuable addiction to your academics and career path.",
          "You won't be alone in this journey. Learn directly from experienced mental health professionals who guide, support, and challenge you to grow.",
          "From counselling techniques to communication and leadership, our engaging, gamified workshops will help you gain practical skills you can use anywhere."
        ],
        "cards": [
          {
            "title": "What you will get.",
            "body": "We’ve tried to give you everything you’ve been looking for — and a little more. Yes, we know documentation matters, and you’ll get all of that sorted. But beyond that, it’s about real conversations, honest reflections, learning that sticks, and moments you’ll carry with you long after it’s over.",
            "items": []
          }
        ]
      },
      {
        "heading": "",
        "paras": [
          "At the end of your 3-month journey, you'll receive an official certificate that validates your experience, effort, and skills- a valuable addiction to your academics and career path.",
          "You won't be alone in this journey. Learn directly from experienced mental health professionals who guide, support, and challenge you to grow.",
          "From counselling techniques to communication and leadership, our engaging, gamified workshops will help you gain practical skills you can use anywhere."
        ],
        "cards": [
          {
            "title": "What you will get.",
            "body": "We’ve tried to give you everything you’ve been looking for — and a little more. Yes, we know documentation matters, and you’ll get all of that sorted. But beyond that, it’s about real conversations, honest reflections, learning that sticks, and moments you’ll carry with you long after it’s over.",
            "items": []
          }
        ]
      },
      {
        "heading": "#BeThePsychologistYouDreamedOf",
        "paras": [],
        "cards": []
      },
      {
        "heading": "Ready to Apply?",
        "paras": [
          "Hey, It's a free Internship So the seats are limited Register now!",
          "Fill out the form now — if you're selected, our team will give you a call to join the very first batch."
        ],
        "cards": []
      }
    ]
  },
  "sex-education": {
    "slug": "sex-education",
    "group": "MISSING",
    "title": "Best Malayali Psychologist for SEX-ED",
    "intro": "Porn addiction can quietly take over daily life, affecting relationships, focus, and emotional health. When it starts to feel out of your control, it’s a sign to reach out. With the right support and online counselling for porn addiction, real change is not only possible—it’s within reach.",
    "seo": {
      "title": "Best Malayali Psychologist for SEX-ED | Koott",
      "description": "Learn about sex education at Koott. Gain valuable insights and guidance to promote healthy relationships and well-being.",
      "image": "https://static.wixstatic.com/media/624142_ea15ab4e7437403e9f749c71a2bc90a7%7Emv2.png"
    },
    "sections": [
      {
        "heading": "Best Malayalam Online counselling for PORN ADDICTION",
        "paras": [
          "80% of our clients say they feel more in control after therapy",
          "Your first step is simply talking to someone who listens.",
          "Trusted by 1000s of Malayalis across the world"
        ],
        "cards": []
      },
      {
        "heading": "Best Malayalam Online counselling for PORN ADDICTION",
        "paras": [
          "Porn addiction can quietly take over daily life, affecting relationships, focus, and emotional health. When it starts to feel out of your control, it’s a sign to reach out. With the right support and online counselling for porn addiction, real change is not only possible—it’s within reach.",
          "80% of our clients say they feel more in control after therapy",
          "Your first step is simply talking to someone who listens.",
          "Trusted by 1000s of Malayalis across the world"
        ],
        "cards": []
      },
      {
        "heading": "How Common Is Porn Addiction?",
        "paras": [
          "More people than ever are struggling with compulsive porn use, often without realizing the full impact it has on their life, focus, or relationships.",
          "With smartphones and private browsing, it’s easier than ever to fall into repetitive use, especially during lonely or anxious moments.",
          "The more you watch, the more your brain starts to crave it, like a habit that’s hard to break, even when deep down, you want to stop",
          "Many people turn to pornography to escape emotional pain, boredom, or pressure, without realizing it’s becoming a habit.",
          "Overuse of porn can affect how we connect with real partners—causing distance, dissatisfaction, or feelings of guilt and shame."
        ],
        "cards": [
          {
            "title": "60%",
            "body": "Men aged 18–35 report struggling to control their porn habits, affecting focus, mood, and relationships.",
            "items": []
          },
          {
            "title": "80%",
            "body": "people who seek help for this issue say they didn’t fully realize how deeply it was affecting them",
            "items": []
          },
          {
            "title": "70%",
            "body": "individuals facing porn-related challenges also report feeling disconnected in their relationships.",
            "items": []
          },
          {
            "title": "Why Is Porn Addiction Increasing?",
            "body": "Instant Access Everywhere",
            "items": []
          }
        ]
      },
      {
        "heading": "Do I Have a Porn Addiction?",
        "paras": [
          "It’s okay to ask yourself this question. Sometimes, it’s hard to know if your porn habits are just something you do occasionally or if they’re starting to affect your life in ways that don’t feel good.",
          "This short self-check can help you better understand your behavior. It’s not a diagnosis, but it’s a helpful first step.",
          "You keep watching even when you want to stop or cut back",
          "Porn takes up a big part of your day, sometimes replacing work, sleep, or time.",
          "It’s affecting your relationships",
          "You feel distant from your partner, or it's causing trust issues and arguments.",
          "You find yourself needing more extreme or different content to feel satisfied.",
          "Note: This self-check is for awareness only. It’s not a medical diagnosis. But if anything here feels true for you, it might be time to talk to someone."
        ],
        "cards": [
          {
            "title": "Signs That Might Show There’s a Problem",
            "body": "You feel like you’ve lost control",
            "items": []
          }
        ]
      },
      {
        "heading": "Signs You Might Be Struggling with Porn Addiction",
        "paras": [
          "Not all habits feel like a problem right away. But when porn use starts to affect your life, emotions, or relationships—it may be a sign to pause and reflect. Recognizing the symptoms early is the first step toward healing.",
          "You keep going back, even when you want to stop",
          "You’ve tried to quit or cut back—but it never seems to last.",
          "No matter how many times you decide to stop, you always end up watching again.",
          "You feel irritated or low when you don’t watch",
          "You get restless, anxious, or moody when you try to stop.",
          "When you don’t watch, you feel on edge. You can’t focus or relax.",
          "It’s taking up more and more of your time",
          "You spend long hours watching, often skipping sleep, work, or social time.",
          "You lose track of time and end up watching for hours.",
          "Your relationships or daily life are affected",
          "Porn use starts to cause arguments, emotional distance, or poor work performance.",
          "Your partner is hurt by it, and you feel guilty—but you don’t know how to stop.”",
          "You don’t have to hit “rock bottom” to seek support. Here’s when it might be the right time to talk to someone:",
          "✅ Porn is getting in the way of your routine, goals, or relationships ✅ You've tried to stop, but it hasn’t worked ✅ You feel guilt, shame, or emotional distress after watching",
          "Porn addiction is real and it’s treatable",
          "At Koott, our psychologists help you explore the emotional patterns behind it and find better ways to cope. You’re not alone in this."
        ],
        "cards": []
      }
    ]
  },
  "general-issues": {
    "slug": "general-issues",
    "group": "MISSING",
    "title": "Best Online Counselling platform in Kerala, Find your Malayalee Counsellor.",
    "intro": "Koott offers online counselling in Malayalam with friendly, licensed therapists dedicated to your mental and emotional well-being.",
    "lines": [
      "⚡ 1000+ People Treated",
      "🤍 99% Satisfaction",
      "Get a free consultation from Clinical Psychologist"
    ],
    "actions": [
      {
        "label": "WhatsApp Now",
        "href": whatsappUrl(),
        "tone": "dark",
        "external": true
      }
    ],
    "seo": {
      "title": "Online Counselling Kerala | Koott | No. 1 Malayali Counselling",
      "description": "Don't struggle alone in Kerala. Get online therapy in Malayalam with Koott's #1 Malayali therapists. Start feeling better today!",
      "noindex": true,
      "image": "https://static.wixstatic.com/media/624142_ea15ab4e7437403e9f749c71a2bc90a7~mv2.png"
    },
    "sections": [
      {
        "heading": "",
        "label": "What Koott offers",
        "blocks": [
          {
            "kind": "rows",
            "label": "What Koott offers",
            "items": [
              {
                "href": "/selfhelp",
                "label": "Better You",
                "shape": "ring",
                "colour": "lime"
              },
              {
                "href": "/psychotherapy",
                "label": "Therapy",
                "shape": "half",
                "colour": "blue"
              },
              {
                "href": "/psychiatry",
                "label": "Psychiatry",
                "shape": "star",
                "colour": "orange"
              }
            ]
          }
        ]
      },
      {
        "heading": "Why Koott is the No. 1 Malayali Counselling Platform",
        "blocks": [
          {
            "kind": "p",
            "text": "Koott is a passion project of Malayali counsellors, Psychologists and Psychiatrists to bring powerful transformation to individuals in a world where 13% of us need psychological help, and 7/10 individuals' productivity is reduced due to a lack of mental health support. Our mission is to help individuals to pursue their lives with greater clarity, purpose, and passion. We ensure world-class coaching, counselling, therapy, and psychiatry with the experts in the industry, and with our proven effectiveness embedded with the latest technology, we make sure to create hyper-personalized experiences that motivate and inspire individuals."
          }
        ]
      },
      {
        "heading": "Malayali needs a Malayali Counsellor and therapist, But WHY?",
        "blocks": [
          {
            "kind": "p",
            "text": "As Malayalees, we need our therapist to sense what a Malayali can feel as well as what about a Malayali can worry. Hence, we are unique and we designed a special one for Keralite."
          },
          {
            "kind": "link",
            "label": "LEARN MORE",
            "href": "/post/malayalee-theapist",
            "tone": "dark"
          }
        ]
      },
      {
        "heading": "Our promises to you.",
        "blocks": [
          {
            "kind": "numbered",
            "items": [
              {
                "title": "Confidentiality",
                "body": "Your stories are sealed here like the universe holds secrets."
              },
              {
                "title": "Keen Analysis",
                "body": "Your worries are cross-examined to bring out solutions for you."
              },
              {
                "title": "Excellence",
                "body": "Find the best in the city in koott with top-notch services"
              },
              {
                "title": "Convenience",
                "body": "When, what, and how you need is a command to us."
              }
            ]
          }
        ]
      },
      {
        "heading": "What we help with and more.",
        "blocks": [
          {
            "kind": "h3",
            "text": "Relationships"
          },
          {
            "kind": "p",
            "text": "Negative social interactions and relationships leads to depression, anxiety and suicidal ideation"
          },
          {
            "kind": "p",
            "text": "The whole of life can be navigated with the quality of relationship you have with everyone and anyone, especially the important people in your life."
          },
          {
            "kind": "p",
            "text": "Why do we always wait the worse incident to happen to take action?"
          },
          {
            "kind": "link",
            "label": "Book Now",
            "href": "/book-malayali-psychologists",
            "tone": "dark"
          },
          {
            "kind": "h3",
            "text": "Your child, Our future"
          },
          {
            "kind": "p",
            "text": "1 in 7 children in Kerala suffer from psychological, emotional and behavioral conditions"
          },
          {
            "kind": "p",
            "text": "What they are going through is equally important as what adults face, and even more scarier than how we see it. It’s high time to KNOW YOUR CHILD before they loose their best."
          },
          {
            "kind": "link",
            "label": "Book Now",
            "href": "/book-malayali-psychologists",
            "tone": "dark"
          },
          {
            "kind": "h3",
            "text": "Addictions & Drug Abuse"
          },
          {
            "kind": "p",
            "text": "5.3% of Malayalees have alcohol dependency and the drug abuse, you know better than us!"
          },
          {
            "kind": "p",
            "text": "It's fun but when do we know we have to stop. Sometimes we cant just stop by ourselves. Let that be porn, drugs or anything you will feel addicted. Get help!"
          },
          {
            "kind": "link",
            "label": "Book Now",
            "href": "/book-malayali-psychologists",
            "tone": "dark"
          },
          {
            "kind": "h3",
            "text": "Anxiety and Depression"
          },
          {
            "kind": "p",
            "text": "Kerala is in top 10 states of anxiety and depressive disorders"
          },
          {
            "kind": "p",
            "text": "Anxiety puts you in extreme worry due to anticipation of probelm and Depression on the other end put you in numbness and extreme darkness. You will not realize when its becomes a disorder to affect all your life."
          },
          {
            "kind": "link",
            "label": "Book Now",
            "href": "/book-malayali-psychologists",
            "tone": "dark"
          },
          {
            "kind": "h3",
            "text": "Self Improvements & Growth"
          },
          {
            "kind": "p",
            "text": "Know yourself better to know the world around you."
          },
          {
            "kind": "p",
            "text": "Can you improve yourself by knowing you in depth?"
          },
          {
            "kind": "p",
            "text": "Yes, You can! Its like machine you know better you get better results or simply being more productive."
          },
          {
            "kind": "link",
            "label": "Book Now",
            "href": "/book-malayali-psychologists",
            "tone": "dark"
          },
          {
            "kind": "h3",
            "text": "Stress & Sleep"
          },
          {
            "kind": "p",
            "text": "The prevalence of psychological distress is more than 35% in Kerala"
          },
          {
            "kind": "p",
            "text": "Being stressed about having stress, isn't it very frightening? Daily hazards can be overwhelming and affect your ability to deal with events which seems to be easy to others or to you as well. Neglecting what you are going through can lead to major stress disorders"
          },
          {
            "kind": "link",
            "label": "Book Now",
            "href": "/book-malayali-psychologists",
            "tone": "dark"
          }
        ]
      },
      {
        "heading": "Kerala's best counsellors are your koott now.",
        "subtitle": "We pick the best of the best by looking at their experience and qualification to help and understand you better.",
        "therapists": true
      },
      {
        "heading": "How easy it is ?",
        "blocks": [
          {
            "kind": "numbered",
            "items": [
              {
                "title": "Register with us.",
                "body": "Fill the form, You could also use a nick-name"
              },
              {
                "title": "We will contact you.",
                "body": "Let it be a WhatsApp, Phone call, or Email."
              },
              {
                "title": "Start Therapy",
                "body": "At your comfortable schedule and space"
              }
            ]
          }
        ]
      },
      {
        "heading": "Not a star now, but I can grow myself to a star.",
        "blocks": [
          {
            "kind": "p",
            "text": "I was all set to be the independent woman who is the star to the family, a superstar in the workplace, society values, and idealizes. But all that dream was broken into pieces when I started actually working. I couldn't take a single decision easily and I started to feel misfit in the office. My colleagues were really nice, but I thought I was less than everybody. I kept on worrying about their judgments, I kept on blaming myself for every problem. This made a negative impact on my family life as well. My husband was worried about my constant sad face and he made me attend psychological help. I was very reluctant at first, but he literally made me do it and now I am very grateful to him. It really helped me to improve my confidence. It made me think of my worthiness and now I can live life a lot more like what I have dreamt of. I am at least shining as a star."
          }
        ]
      },
      {
        "heading": "Get help. Get Better. Book your Therapist today.",
        "blocks": [
          {
            "kind": "link",
            "label": "Book Now",
            "href": "/book-malayali-psychologists",
            "tone": "dark"
          }
        ]
      }
    ]
  },
  "student-counselling-discount": {
    "slug": "student-counselling-discount",
    "group": "MISSING",
    "title": "Student Counselling with Special Student Discount",
    "intro": "Online counselling and therapy for students in Kerala and around the world. Talk to licensed psychologists who understand exam stress, career pressure, anxiety, relationships, and student life.",
    "seo": {
      "title": "Student Counselling in Malayalam | Special Student Discount | Koott",
      "description": "Affordable online counselling for students. Get support for exam stress, anxiety, academic pressure, career confusion, and student life challenges. Special student discount available at Koott.",
      "image": "https://static.wixstatic.com/media/624142_8e86ef0b23ff4aada4621f329dd60453~mv2.jpg"
    },
    "sections": [
      {
        "heading": "Student Counselling with Special Student Discount",
        "paras": [
          "✔ All the content below is verified by experienced health psychologist, Shuhaima Hanna Katti."
        ],
        "cards": [
          {
            "title": "9 out of 10",
            "body": "Students said therapy helped them feel more confident and less alone.",
            "items": []
          },
          {
            "title": "92%",
            "body": "Students felt less overwhelmed and more in control after a few sessions.",
            "items": []
          },
          {
            "title": "33,400+",
            "body": "Hours spent listening, supporting, and helping people move forward.",
            "items": []
          },
          {
            "title": "4.9/5",
            "body": "Rated by people who trusted Koott during some of life's toughest moments.",
            "items": []
          }
        ]
      },
      {
        "heading": "Experienced mental health professionals for OCD treatment.",
        "paras": [
          "We made it easy for you to choose.",
          "Helps you manage stress, anxiety, and relationship concerns, while supporting you through emotional overwhelm, low mood, and everyday life challenges.",
          "Licensed Clinical Psychologist (M.Phil.) specializing in assessments, individual therapy, and child & adolescent mental health using CBT and EFT.",
          "A Ph.D. psychologist with M.Phil. (UiB, Norway), supporting adolescents, women, parents, and couples through trauma-informed, compassionate care.",
          "Consultant Psychologist with 10+ years’ experience supporting individuals and couples through CBT, Mindfulness, and Positive Psychology."
        ],
        "cards": []
      },
      {
        "heading": "How Online Counselling Works at Koott",
        "paras": [
          "We make it easy for you to get support for OCD, helping you manage your thoughts and routines with comfort."
        ],
        "cards": [
          {
            "title": "Choose a Therapist",
            "body": "Select from our licensed psychologists who understand your OCD and related struggles.",
            "items": []
          },
          {
            "title": "Book a Session",
            "body": "Schedule your online session with us easily at a time that is convenient for you.",
            "items": []
          },
          {
            "title": "Attend Online Session",
            "body": "Join your video or audio session online via Google Meet from a place where you feel comfortable.",
            "items": []
          },
          {
            "title": "Continuous Support",
            "body": "Get our ongoing guidance and regular follow-ups to ensure you stay consistent and improve.",
            "items": []
          }
        ]
      },
      {
        "heading": "Why Koott for OCD treatment?",
        "paras": [
          "Choosing adequate support can make a big difference in managing OCD. At Koott, our focus is to understand your experiences and help you find practical ways to feel more in control."
        ],
        "cards": [
          {
            "title": "Experienced Therapist",
            "body": "Our qualified therapists understand your OCD patterns and provide you with supportive care.",
            "items": []
          },
          {
            "title": "Evidence-Based Approach",
            "body": "We use proven methods to help you manage obsessions and reduce compulsions.",
            "items": []
          },
          {
            "title": "Personalized Care",
            "body": "Each session is customised for your unique thoughts, triggers and specific needs.",
            "items": []
          },
          {
            "title": "Continuous Support",
            "body": "We provide ongoing support to help you maintain consistency and make progress.",
            "items": []
          }
        ]
      },
      {
        "heading": "Affordable Online Therapy Plans",
        "paras": [
          "We offer flexible and affordable online therapy plans to help you manage OCD with ease and consistent support."
        ],
        "cards": [
          {
            "title": "Counselling/ Psychotherapy",
            "body": "One-on-one sessions to help you understand intrusive thoughts and manage compulsions with a therapist.",
            "items": []
          },
          {
            "title": "Psychiatry",
            "body": "Get medical support and expert guidance to manage OCD symptoms along with therapy when needed.",
            "items": []
          }
        ]
      },
      {
        "heading": "",
        "paras": [
          "Take the first step today—connect with a licensed therapist in Kerala to manage OCD and build a calmer, more balanced daily life."
        ],
        "cards": []
      },
      {
        "heading": "What is OCD?",
        "paras": [
          "Obsessive-Compulsive Disorder (OCD) is a type of mental health condition that affects your thoughts, behaviors, and daily functioning. You experience unwanted and repetitive thoughts (obsessions) and compulsions to perform certain actions to reduce anxiety. It is more than just being clean, neat or organised. When OCD becomes intense, simple daily routines such as working, studying, or interacting with other people can feel difficult to manage.",
          "In Kerala, people may describe it as “overthinking,” “checking again and again,” or “fear-based habits,” but it is a recognized medical condition, not an individual weakness. Clinically, OCD is classified under the ICD-10 code F42. Globally, millions of people live with OCD. It is a common anxiety-related condition. The good news is that OCD is treatable with the right support, therapy and structured guidance."
        ],
        "cards": []
      },
      {
        "heading": "",
        "paras": [],
        "cards": [
          {
            "title": "Mind",
            "body": "Recurring thoughts and fears make it hard for you to focus and to feel relaxed.",
            "items": []
          },
          {
            "title": "Emotions",
            "body": "Anxiety can cause tension, restlessness and physical discomfort to you.",
            "items": []
          },
          {
            "title": "Energy",
            "body": "You may feel exhausted from constant thoughts and repetitive actions.",
            "items": []
          },
          {
            "title": "Life",
            "body": "OCD may affect your routine, relationships, work and daily functioning.",
            "items": []
          }
        ]
      },
      {
        "heading": "Common Signs and Symptoms of OCD",
        "paras": [
          "You may not notice all the signs at once, but if any of these feel familiar, recognizing them early can help you seek the right support and manage OCD more effectively."
        ],
        "cards": [
          {
            "title": "Repeated Thoughts",
            "body": "You may have unwanted thoughts that keep coming back and make it hard for you to control.",
            "items": []
          },
          {
            "title": "Anxiety if Skipped",
            "body": "You might feel anxious if you do not complete certain tasks or routines as you scheduled.",
            "items": []
          },
          {
            "title": "Frequent Checking",
            "body": "You always check locks, switches, or tasks again and again to feel safe and avoid danger.",
            "items": []
          },
          {
            "title": "Repeating Actions",
            "body": "You may feel the need to repeat your actions like checking, cleaning or counting often.",
            "items": []
          },
          {
            "title": "Need for Order",
            "body": "You start feeling uncomfortable unless things are arranged in a fixed or perfect way you wanted.",
            "items": []
          },
          {
            "title": "Avoiding Situations",
            "body": "You tend to do anything to avoid places or situations that trigger your thoughts or fears.",
            "items": []
          },
          {
            "title": "Fear of Mistakes",
            "body": "You may worry that something bad will happen if things are not done in a way you feel is right.",
            "items": []
          },
          {
            "title": "Intrusive Thoughts",
            "body": "You may have upsetting thoughts that feel difficult to ignore, no matter how hard you try.",
            "items": []
          },
          {
            "title": "Time-Consuming Habits",
            "body": "You may spend more time on these thoughts or actions everyday, compromising important things.",
            "items": []
          }
        ]
      },
      {
        "heading": "When should you seek help for OCD?",
        "paras": [
          "As OCD continues, it might become difficult to manage on your own over time. And if it starts affecting your thoughts, routines or daily life, seeking help early can make things easier to manage."
        ],
        "cards": [
          {
            "title": "Repeated Thoughts Increase",
            "body": "If unpleasant thoughts keep coming back and feel difficult to manage. It might be time to seek support.",
            "items": []
          },
          {
            "title": "Compulsions Take Time",
            "body": "You spend a lot of time on repetitive tasks like checking or cleaning, and help can make a big difference.",
            "items": []
          },
          {
            "title": "Anxiety Feels High",
            "body": "The level of your anxiety increases when you try to resist your thoughts and actions. Support can be helpful.",
            "items": []
          },
          {
            "title": "Daily Routine Is Affected",
            "body": "If OCD starts interfering with your daily work, studies and everyday tasks, it is important to seek support.",
            "items": []
          },
          {
            "title": "Avoiding Situations",
            "body": "You start avoiding places or situations due to fear or triggers. Counselling can help you to overcome them.",
            "items": []
          },
          {
            "title": "Feeling Stuck or Tired",
            "body": "If OCD feels exhausting or becomes hard to manage alone, then reaching out might support your recovery.",
            "items": []
          }
        ]
      },
      {
        "heading": "",
        "paras": [],
        "cards": [
          {
            "title": "Book a session with our psychologist.",
            "body": "At Koott, we help you understand your OCD patterns, so you can start your journey toward relief and control.",
            "items": []
          }
        ]
      },
      {
        "heading": "Types of OCD We Treat",
        "paras": [
          "OCD may show up in different ways for each of us. At Koott, we can assist you in understanding your patterns and help you manage them with the right care and support."
        ],
        "cards": [
          {
            "title": "Contamination OCD",
            "body": "You excessively clean, wash or avoid certain places or objects because of fear of germs, dirt and illness.",
            "items": []
          },
          {
            "title": "Intrusive Thoughts OCD",
            "body": "Unpleasant thoughts might appear repeatedly and feel disturbing, even if they do not represent your genuine intentions.",
            "items": []
          },
          {
            "title": "Checking OCD",
            "body": "You may constantly check locks, switches and tasks to make sure everything is secure and nothing goes wrong.",
            "items": []
          },
          {
            "title": "Harm OCD",
            "body": "You might fear accidentally hurting yourself or others, which leads you to constant worry and mental checking.",
            "items": []
          },
          {
            "title": "Symmetry and Order OCD",
            "body": "You feel a strong desire for things to be arranged in a certain way, causing discomfort if things do not feel right.",
            "items": []
          },
          {
            "title": "Religious or Moral OCD",
            "body": "You may experience intense guilt or worry about doing things the right way, often connected to beliefs or values.",
            "items": []
          }
        ]
      },
      {
        "heading": "How Does Therapy Help with OCD",
        "paras": [
          "Through gentle guidance, therapy helps lighten emotional burdens. It brings balance and restores a sense of peace to everyday life."
        ],
        "cards": [
          {
            "title": "Safe Space to Share",
            "body": "You can express your thoughts, ideas and compulsions freely without fear or judgment.",
            "items": []
          },
          {
            "title": "Understand Your Thoughts",
            "body": "We can assist you in understanding the reason behind certain thoughts and urges that keep repeating.",
            "items": []
          },
          {
            "title": "Recognize Thought Patterns",
            "body": "You become aware of your obsessive thoughts and how they influence your behaviours.",
            "items": []
          },
          {
            "title": "Address Root Triggers",
            "body": "We explore the underlying triggers of your fear, anxiety, or past traumatic experiences.",
            "items": []
          },
          {
            "title": "Learn Coping Techniques",
            "body": "You learn practical and useful tools to manage compulsions and reduce your anxiety.",
            "items": []
          },
          {
            "title": "Build Better Control",
            "body": "You learn to respond to thoughts with much more control and confidence over time.",
            "items": []
          },
          {
            "title": "Feel Relief and Balance",
            "body": "With genuine support, you can reduce stress and feel calmer in your everyday life.",
            "items": []
          }
        ]
      },
      {
        "heading": "",
        "paras": [
          "Connecting with a licensed therapist can help you manage OCD and feel more in control of your thoughts and daily life."
        ],
        "cards": []
      },
      {
        "heading": "Support for Related Concerns",
        "paras": [
          "We understand that OCD often brings anxiety, depression, or struggles with panic attacks along, and we provide help and support with those too."
        ],
        "cards": [
          {
            "title": "Anxiety",
            "body": "Anxiety Disorders frequently show up alongside OCD. Anxiety may intensify and complicate obsessive thoughts, making it difficult to manage them.",
            "items": []
          },
          {
            "title": "Depression",
            "body": "Depression may arise from the emotional toll of OCD. Depression may cause one to feel tired, demotivated, and unmotivated in engaging in pleasurable activities.",
            "items": []
          },
          {
            "title": "Panic Attacks",
            "body": "Panic Attacks may occur due to overwhelming obsessions. One may experience an accelerated heartbeat and may feel out of control.",
            "items": []
          }
        ]
      },
      {
        "heading": "Confused, how to start?",
        "paras": [
          "We’re committed to bringing some of the best, most qualified and experienced psychologists from across India to the world."
        ],
        "cards": []
      },
      {
        "heading": "FAQ's",
        "paras": [],
        "cards": []
      }
    ]
  },
  "womens-mental-health": {
    "slug": "womens-mental-health",
    "group": "MISSING",
    "title": "Personalized Mental Health Care for Women through Online Counseling",
    "intro": "Your mental health is deeply connected to your physical, emotional, and hormonal well-being. When one area is out of balance, it can impact every part of your life.",
    "seo": {
      "title": "Best Malayali Psychologist for Trauma Counselling | Koott",
      "description": "Get help for Trauma Counselling with a Malayali Psychologist. They provide support that understands your culture. Start feeling better today!",
      "image": "https://static.wixstatic.com/media/624142_a98de533038445ef8167c165ac13f62e~mv2.png"
    },
    "sections": [
      {
        "heading": "Personalized Mental Health Care for Women through Online Counseling",
        "paras": [
          "Get a free consultation from Clinical Psychologist",
          "Women’s health is about more than just physical well-being—",
          "it includes mental, emotional, and hormonal balance..read more",
          "Get a free consultation from Clinical Psychologist"
        ],
        "cards": []
      },
      {
        "heading": "Why Women’s Mental Health Needs Special Attention?",
        "paras": [
          "Postpartum stress or depression",
          "A persistent endocrine disorder affecting approximately 20% of women.",
          "This can lead to social challenges like:",
          "A severe endocrine and mood disorder, considered a more intense and less common variant of premenstrual syndrome (PMS), impacting 3–9% of women who menstruate.",
          "This can lead to social challenges like:",
          "Approximately 45% of women of reproductive age use hormonal contraceptives for birth control or managing hormonal imbalances.",
          "This can lead to social challenges like:",
          "Around 43% of women face sexual health challenges such as vaginismus (painful penetration) and anorgasmia (difficulty experiencing orgasm).",
          "This can lead to social challenges like:",
          "Women undergoing in-vitro fertilization (IVF) may face various health challenges before, during, and after the procedure.",
          "This can lead to social challenges like:",
          "From pregnancy to postpartum, women experience various challenges related to the natural course of pregnancy or related complications.",
          "This can lead to social challenges like:",
          "A natural process where ovulation ceases, typically occurring in women between the ages of 45 and 55.",
          "This can lead to social challenges like:"
        ],
        "cards": [
          {
            "title": "What affects your body, affects your mind.",
            "body": "Hormones influence how we feel, function, and connect with the world, whether it's due to natural age-related changes or underlying hormonal imbalances.",
            "items": [
              "Weight management issues",
              "Irregular periods",
              "Ovarian cysts",
              "Excess facial/body hair",
              "Hair thinning or loss",
              "Poor sleep quality",
              "Brain fog",
              "Insulin resistance",
              "Tired all day",
              "Irritable and stressed",
              "Anxious or depressed",
              "Paranoid or panicky",
              "Numb or confused",
              "Low in self-worth and confidence",
              "Low stress tolerance and mood swings",
              "Trouble focusing or remembering things",
              "Lack of motivation for enjoyable activities",
              "Difficulty maintaining personal relationships",
              "Struggling to meet work demands or expectations",
              "Painful periods (dysmenorrhea)",
              "Pelvic pressure or heaviness",
              "Muscle spasms and heart palpitations",
              "Abdominal cramps and lower back pain",
              "Increased appetite, bloating, and nausea",
              "Trouble sleeping",
              "Reduced sex drive",
              "Irritable and nervous",
              "Extremely tired and overwhelmed",
              "Angry or agitated",
              "Anxious and forgetful",
              "Confused or distracted",
              "Paranoid and emotionally sensitive",
              "Low in self-image, self-worth, and confidence",
              "Lower stress tolerance and frequent mood swings",
              "Difficulty focusing or remembering details",
              "Reduced energy and motivation for activities once enjoyed",
              "Struggles to maintain personal relationships",
              "Challenges in meeting professional responsibilities or expectations",
              "Headaches",
              "Nausea",
              "Unexplained weight gain or loss",
              "Breast tenderness",
              "Spotting between periods",
              "Changes in sex drive",
              "Fluctuating blood pressure",
              "Depressed or anxious",
              "Confused and irritable",
              "Prone to anger outbursts or sudden crying spells",
              "Lower stress tolerance with frequent mood swings",
              "Reduced motivation for activities once enjoyed",
              "Struggles in maintaining personal relationships",
              "Challenges in meeting professional expectations or demands",
              "nvoluntary painful vaginal or pelvic spasms",
              "Reduced or absent sex drive",
              "Delayed or absent orgasm",
              "Anxious or overly cautious about intimacy",
              "Depressed or hopeless",
              "Experiencing body dysmorphia",
              "Shame, anxiety, or disconnection from your physical appearance",
              "Difficulty forming and maintaining personal relationships",
              "Tendency to self-isolate due to low self-esteem and confidence",
              "Lack of motivation to participate in activities once enjoyed",
              "Struggles to meet professional demands and expectations",
              "Bleeding or infection after the procedure",
              "Ovarian Hyperstimulation Syndrome (painful or swollen ovaries)",
              "Breast tenderness from high estrogen levels",
              "Decreased libido",
              "Mild bloating or constipation",
              "Light cramping",
              "Miscarriage",
              "Ectopic or multiple pregnancies",
              "Stressed and depressed (with a higher risk of clinical depression)",
              "Anxious and with low self-esteem",
              "Irritable, sad, or grieving",
              "Jealous, isolated, and alone",
              "Lifestyle changes due to financial strain from ongoing treatments",
              "Tension in social or family relationships due to stigma",
              "Challenges in meeting professional demands or expectations",
              "Digestive issues like nausea, bloating, and constipation",
              "Uterine cramping",
              "Food cravings or aversions",
              "Changes in body weight",
              "Fatigue",
              "Frequent urination",
              "Spotting or unusual bleeding due to complications",
              "Loss of appetite or overeating",
              "Sleep disturbances (insomnia or excessive sleep)",
              "Headaches and body aches",
              "Night sweats",
              "Breast and perineum pain or soreness",
              "Moody, anxious, or exhausted",
              "Excessively sleepy or drowsy",
              "Depressed or disconnected from your baby",
              "Restless, panicky, or like a different person",
              "Having thoughts of harming yourself or your baby",
              "Trouble focusing or remembering",
              "Reduced motivation or energy for activities once enjoyed",
              "Struggling to meet professional expectations or demands",
              "Irregular or heavy periods during perimenopause",
              "Hormonal headaches",
              "Joint issues (e.g., osteoporosis)",
              "Hot flashes or night sweats",
              "Heart palpitations",
              "Sleep disturbances",
              "Difficulty concentrating or memory problems",
              "Dizziness",
              "Weight gain",
              "Bladder issues",
              "Vaginal dryness",
              "Mood swings",
              "Anxiety or depression",
              "Panic attacks",
              "Forgetfulness",
              "Decreased stress tolerance with frequent mood swings",
              "Difficulty focusing or remembering",
              "Lack of motivation or energy for previously enjoyable activities",
              "Challenges in maintaining personal relationships",
              "Struggles to meet professional demands or expectations"
            ]
          },
          {
            "title": "Feeling unsure about your next step? Let’s find the clarity you need to move forward with confidence.",
            "body": "Reach out to a therapist now and don't let anything hold you back.",
            "items": []
          }
        ]
      },
      {
        "heading": "Why Women’s Mental Health Needs Special Attention?",
        "paras": [
          "Postpartum stress or depression"
        ],
        "cards": []
      },
      {
        "heading": "",
        "paras": [
          "Feeling a bit blue due to an undiagnosed mental health concern.",
          "Personalized sessions with certified Professionals to address your concerns and make gradual progress.",
          "Make some big changes, and meet the improved, new you!",
          "Aswathy Sampath, a clinical psychologist with over 5 years of experience and an M.Phil. from Manipal University, provides therapy in Malayalam, English, Kannada, and Tamil. She helps clients untangle life’s challenges, focusing on women’s health, relationships, anxiety, mood, self-harm, adolescent concerns, sexual health, academic struggles, and behavior therapy.",
          "Shuhaima Hanna Katti is a Health Psychologist with a master's degree in Health Psychology with extensive training in Counselling Psychology from the University of Hyderabad. She has been working in different fields of mental health awareness sectors along with her studies for the past 3 years. She has gained field experience through her internships and workshops for therapy techniques. Her research area is the health and well-being of children and adolescents."
        ],
        "cards": [
          {
            "title": "Koott is Easy, Simple & Confidential",
            "body": "Our psychologists offer expert counseling that is effective, budget-friendly, and tailored to your specific needs.",
            "items": []
          },
          {
            "title": "Here are some top online Malayali psychologists for Womens Mental Health Counselling👇",
            "body": "Aswathi is a Counseling Psychologist and a Counselor with an M.Phil in Psychology and an ongoing Ph.D. from the prestigious Christ University, Bengaluru, and 7+ years of experience in the field of Psychology",
            "items": []
          }
        ]
      },
      {
        "heading": "",
        "paras": [
          "Feeling a bit blue due to an undiagnosed mental health concern.",
          "Personalized sessions with certified Professionals to address your concerns and make gradual progress.",
          "Make some big changes, and meet the improved, new you!"
        ],
        "cards": [
          {
            "title": "Koott is Easy, Simple & Confidential",
            "body": "Our psychologists offer expert counseling that is effective, budget-friendly, and tailored to your specific needs.",
            "items": []
          }
        ]
      },
      {
        "heading": "Why Women’s Mental Health Needs Special Attention?",
        "paras": [
          "Only 25% of us take help, We Malayalees and our Depression!",
          "\"Depression is a physiological condition that needs to be managed in a normal way.\" The challenge lies in overcoming the stigma associated with mental health issues.",
          "Everybody has depression nowadays | Celebrities on Depression",
          "Do we genuinely grasp the nature of depression, or do we often connect it with mere feelings of sadness? Despite its weight, it's indeed a challenging crown to bear.",
          "Why do you need a Malayali psychologist to tackle depression better?",
          "In a world where Malayalis are spread across many countries, the importance of mental health support that understands their unique experiences cannot be overstated. This article explores why having Malayalee psychologists is crucial for addressing the mental health needs of the global Malayali community, with a focus on conditions like depression."
        ],
        "cards": [
          {
            "title": "MYTY",
            "body": "Postpartum depression affects only first-time mothers.",
            "items": []
          },
          {
            "title": "FACT",
            "body": "Postpartum depression can affect women after any pregnancy, not just their first. It’s influenced by hormonal shifts, sleep deprivation, and the stress of adjusting to new responsibilities, regardless of previous childbirth experiences.",
            "items": []
          }
        ]
      },
      {
        "heading": "Why Women’s Mental Health Needs Special Attention?",
        "paras": [],
        "cards": [
          {
            "title": "MYTY",
            "body": "Postpartum depression affects only first-time mothers.",
            "items": []
          },
          {
            "title": "FACT",
            "body": "Postpartum depression can affect women after any pregnancy, not just their first. It’s influenced by hormonal shifts, sleep deprivation, and the stress of adjusting to new responsibilities, regardless of previous childbirth experiences.",
            "items": []
          }
        ]
      },
      {
        "heading": "",
        "paras": [
          "Only 25% of us take help, We Malayalees and our Depression!",
          "\"Depression is a physiological condition that needs to be managed in a normal way.\" The challenge lies in overcoming the stigma associated with mental health issues.",
          "Everybody has depression nowadays | Celebrities on Depression",
          "Do we genuinely grasp the nature of depression, or do we often connect it with mere feelings of sadness? Despite its weight, it's indeed a challenging crown to bear.",
          "Why do you need a Malayali psychologist to tackle depression better?",
          "In a world where Malayalis are spread across many countries, the importance of mental health support that understands their unique experiences cannot be overstated. This article explores why having Malayalee psychologists is crucial for addressing the mental health needs of the global Malayali community, with a focus on conditions like depression."
        ],
        "cards": []
      }
    ]
  },
  "brampton": {
    "slug": "brampton",
    "group": "LOCATION",
    "title": "#1 Trusted Online Counseling with Expert Malayali Psychologists in Brampton",
    "intro": "Searching for an online psychologist in Brampton? Koott offers compassionate and culturally attuned counseling with skilled Malayali psychologists. Start prioritizing your mental well-being today!",
    "seo": {
      "title": "No1 Malayali Psychologists for Online Counselling Brampton! Koott",
      "description": "Connect with a India's top rated malayali psychologist for online counselling in Brampton. Get the best personilized metal health support from Koott's psychologist!",
      "image": "https://static.wixstatic.com/media/624142_ea15ab4e7437403e9f749c71a2bc90a7%7Emv2.png"
    },
    "sections": [
      {
        "heading": "Kerala's Leading Malayali Psychologists for Online Counselling in Brampton",
        "paras": [
          "Meet Aswathi, a seasoned psychologist with over seven years of experience in guiding individuals toward better mental health. Currently pursuing her Ph.D. at Christ University, Bengaluru, and holding an M.Phil in General Psychology, she combines deep academic expertise with a warm and empathetic counseling approach.",
          "Fluent in Malayalam, English, and Hindi, Aswathi ensures her clients feel heard and supported. Her specialties include addressing stress, anxiety, workplace challenges, depression, phobias, relationship struggles, family conflicts, and academic stress.",
          "Aswathy Sampath is a highly qualified clinical psychologist based in Kochi, with over five years of hands-on therapy experience. She holds an M.Phil. in Clinical Psychology from Manipal University and is fluent in Malayalam, English, Kannada, and Tamil, enabling her to connect with clients from varied cultural backgrounds.",
          "Aswathy views therapy as a collaborative journey toward understanding and overcoming life’s challenges with compassion. By working closely with her clients, she helps them explore their thoughts and behaviors, empowering them to discover their inner strength. Her empathetic and tailored approach fosters a safe environment for healing and personal growth."
        ],
        "cards": [
          {
            "title": "We have got the best Malayali Psychologist from Kerala.",
            "body": "To play, press and hold the enter key. To stop, release the enter key.",
            "items": []
          }
        ]
      },
      {
        "heading": "",
        "paras": [],
        "cards": [
          {
            "title": "We have got the best Malayali Psychologist from Kerala.",
            "body": "To play, press and hold the enter key. To stop, release the enter key.",
            "items": []
          }
        ]
      },
      {
        "heading": "Overall Mental Health & Therapy in Brampton",
        "paras": [
          "In Brampton, conversations around mental health have evolved considerably over the past decade. Just like in many growing communities, Malayalis in Brampton have started prioritizing their mental well-being. The stresses of modern life work pressures, family responsibilities, or adapting to life in a new country make it clear that taking care of mental health is essential for a happy and fulfilling life.",
          "Malayali families in Brampton, often balancing traditional values with modern challenges, are increasingly recognizing the importance of therapy. Counselling is no longer limited to addressing severe mental health conditions; it’s now seen as a proactive approach to maintaining emotional and mental balance. For many Malayalis in Brampton, therapy is a pathway to self-growth, improved relationships, and resilience.",
          "Seeking help from a professional Malayali psychologist in Brampton is a sign of strength and self-awareness. It’s about taking a positive step toward understanding your emotions and navigating life’s challenges.",
          "Here are some of the most common counseling options available online for Malayalis in Brampton:",
          "1. Anxiety and Depression Counseling Stress from work, immigration, or personal life can lead to anxiety and depression. Our psychologists help you manage these challenges and build emotional resilience.",
          "2. Individual Therapy Personal growth, stress management, and emotional healing are the focus here. Work one-on-one with a Malayali psychologist in Brampton to rediscover balance in your life.",
          "3. Couples and Relationship Counseling Cultural differences, communication gaps, or misunderstandings can strain relationships. Our experts provide tools to rebuild trust and nurture healthier relationships.",
          "4. Counseling for Children and Teens For young minds facing school stress, peer pressure, or cultural identity challenges, our therapy helps build self-confidence and emotional strength.",
          "5. Family Counseling Addressing family conflicts becomes easier with the guidance of a professional. Counseling can improve communication and harmony within Malayali families.",
          "6. Online Counseling With busy schedules and commuting challenges, online counseling in Brampton provides a flexible, accessible way to get expert support from the comfort of your home. Our online services are designed to be as effective and personal as face-to-face therapy.",
          "Each option is customized to suit individual needs, ensuring effective and compassionate care.",
          "Engaging with a Malayali psychologist in Brampton ensures that your cultural background and experiences are respected, creating a supportive and understanding environment.",
          "At Koott, we’re redefining affordability by offering budget-friendly online counseling tailored for the Malayali community in Brampton. Our sessions are priced between CAD $20 and $60, providing professional, culturally sensitive care at a fraction of the cost of traditional therapy.",
          "With Koott’s team of experienced Malayali psychologists, accessing quality mental health support in Brampton is now both affordable and convenient, helping you prioritize your emotional well-being without financial stress.",
          "Whether you need guidance for personal issues, family conflicts, or professional stress, our team is here to support you."
        ],
        "cards": [
          {
            "title": "Types of Online Therapy & Counseling in Brampton",
            "body": "Malayalis in Brampton have access to a variety of counselling options tailored to their unique needs. At Koott, we offer culturally sensitive therapy provided by licensed psychologists who understand your language, values, and experiences.",
            "items": []
          },
          {
            "title": "Benefits of Therapy for Malayalis in Brampton",
            "body": "Therapy offers a range of benefits, including:",
            "items": [
              "Improved Mental and Physical Health: A healthier mind contributes to overall well-being.",
              "Better Communication Skills: Learn how to express yourself clearly and resolve conflicts effectively.",
              "Enhanced Relationships: Strengthen bonds with family, friends, and partners.",
              "Practical Coping Strategies: Gain tools to handle stress, emotions, and unexpected challenges.",
              "Increased Confidence: Therapy helps you make informed decisions and take control of your life."
            ]
          },
          {
            "title": "Cost of Counseling or Therapy in Brampton",
            "body": "In Brampton, therapy sessions usually range from CAD $100 to $250, depending on the therapist's qualifications, type of therapy, and session length. For many, this can make accessing mental health services a financial hurdle.",
            "items": []
          },
          {
            "title": "How Koott make it easy for Online Counseling in Brampton?",
            "body": "At Koott, we specialize in providing online counseling for Malayalis in Brampton. Here’s why we stand out:",
            "items": [
              "Culturally Aware Psychologists: Our experts understand the unique challenges faced by Malayalis living in Canada.",
              "Certified Professionals: All our psychologists hold advanced degrees and have extensive experience in providing effective therapy.",
              "Convenience & Accessibility: Book sessions at your convenience and connect with a therapist from the comfort of your home.",
              "Affordable Care: High-quality therapy at competitive rates, ensuring mental health support is accessible to all."
            ]
          }
        ]
      },
      {
        "heading": "Options for Counseling in Brampton",
        "paras": [
          "Online Counseling: The Modern Solution Online counseling provides unmatched convenience for Malayalis in Brampton. You can schedule sessions during lunch breaks, after work, or on weekends. It’s especially beneficial for individuals who:",
          "Prefer privacy and comfort while discussing sensitive topics.",
          "Want access to psychologists familiar with Malayali culture.",
          "Offline Counseling While online therapy is gaining popularity, some individuals may prefer in-person sessions. However, online counseling remains the top choice for many Malayalis due to its accessibility, affordability, and cultural relevance.",
          "These services ensure that Malayalis in Brampton can access culturally sensitive, high-quality psychiatric care tailored to meet their specific mental health needs.",
          "Please note: Koott does not provide immediate crisis support. If you or someone you know needs urgent assistance, contact the helplines listed above.",
          "Make Your Mental Health a Priority",
          "With Koott, accessing a trusted Malayali psychologist in Brampton has never been easier. Our team is here to help you navigate life’s challenges, build resilience, and achieve emotional well-being.",
          "Start your journey today—contact us for online counselling in Brampton!"
        ],
        "cards": [
          {
            "title": "Psychiatry Options in Brampton",
            "body": "For those requiring specialized care, Brampton offers access to exceptional psychiatric services through reputable hospitals and clinics. Facilities like William Osler Health System and nearby centers such as the Centre for Addiction and Mental Health (CAMH) in Toronto provide comprehensive mental health support, including psychiatric evaluations, therapy, and long-term care.",
            "items": []
          },
          {
            "title": "Need Immediate Help?",
            "body": "If you or someone you know is in a crisis, please reach out to:",
            "items": [
              "Emergency Services: Dial 911 for urgent help.",
              "Talk Suicide Canada: Call 1-833-456-4566 (available 24/7).",
              "Kids Help Phone: Call 1-800-668-6868 to speak with a counselor.",
              "Text Crisis Line: Text 45645 to connect with a crisis responder."
            ]
          },
          {
            "title": "Looking for Counseling?",
            "body": "At Koott, we offer online counseling services in Brampton with experienced Malayali psychologists. Our sessions are confidential, affordable, and tailored to your needs, providing culturally sensitive support for your mental health journey.",
            "items": []
          }
        ]
      }
    ]
  },
  "malayalam-online-counselling-in-dubai": {
    "slug": "malayalam-online-counselling-in-dubai",
    "group": "LOCATION",
    "title": "Malayalam Online Counselling in Dubai – Connect with a Verified Psychologist",
    "intro": "🤝 Trusted by over 7,000+ Malayalis | 100% Confidential",
    "seo": {
      "title": "Malayalam Online Counselling in Dubai, UAE | Koott",
      "description": "Get affordable Malayalam Online Counseling with Certified Malayali psychologists in Dubai, UAE. Get Personalized mental health support in Malayalam with Koott.",
      "image": "https://static.wixstatic.com/media/624142_ea15ab4e7437403e9f749c71a2bc90a7%7Emv2.png"
    },
    "sections": [
      {
        "heading": "Malayalam Online Counselling in Dubai – Connect with a Verified Psychologist",
        "paras": [
          "Looking for a trusted Malayali psychologist online in Dubai? At Koott, we provide personalized Malayalam online counselling tailored to your emotional needs. Book your session today and Start healing from stress, anxiety, or sadness – all from your home."
        ],
        "cards": []
      },
      {
        "heading": "Online Counselling Services by Malayali Psychologists in Dubai",
        "paras": [
          "At Koott, we provide personalized Malayalam online counselling services in Dubai that address a wide range of mental health concerns. Whether you're struggling with anxiety, relationship conflicts, or emotional stress, our expert Malayali psychologists in Dubai are here to guide you with culturally sensitive and accessible therapy tailored to your needs.",
          "Whether you’re seeking support for stress, relationships, or mood challenges, our Malayalam online counselling in Dubai is here to guide you. Choose a therapy option that fits your life and start healing today."
        ],
        "cards": [
          {
            "title": "Individual",
            "body": "Therapy for me",
            "items": []
          },
          {
            "title": "Couples",
            "body": "Therapy for us",
            "items": []
          },
          {
            "title": "Teens",
            "body": "For Age 13 - 17",
            "items": []
          },
          {
            "title": "Family",
            "body": "Therapy for our family",
            "items": []
          }
        ]
      },
      {
        "heading": "Online Counselling Services by Malayali Psychologists in Dubai",
        "paras": [
          "At Koott, we provide personalized Malayalam online counselling services in Dubai that address a wide range of mental health concerns. Whether you're struggling with anxiety, relationship conflicts, or emotional stress, our expert Malayali psychologists in Dubai are here to guide you with culturally sensitive and accessible therapy tailored to your needs."
        ],
        "cards": [
          {
            "title": "Individual",
            "body": "Therapy for me",
            "items": []
          },
          {
            "title": "Couples",
            "body": "Therapy for us",
            "items": []
          },
          {
            "title": "Teens",
            "body": "For Age 13 - 17",
            "items": []
          },
          {
            "title": "Family",
            "body": "Therapy for our family",
            "items": []
          }
        ]
      },
      {
        "heading": "Malayalam Online Counselling in Dubai, UAE",
        "paras": [
          "Many Malayalis living in Dubai face emotional challenges from long work hours, distance from family, and cultural shifts. These everyday pressures can lead to stress, anxiety, loneliness, and even sleeplessness.",
          "At Koott, we offer trusted Malayalam online counselling in Dubai with certified Malayali psychologists who understand your language, culture, and the unique struggles of life abroad.",
          "Our online sessions are private, affordable, and flexible—so you can talk from the comfort of your home. Whether you're dealing with emotional overwhelm, relationship stress, or simply need someone to talk to, Malayalam counselling in Dubai can be the first step to better mental well-being.",
          "Thousands of Malayalis in the UAE are now turning to online therapy as a safe, supportive space for healing."
        ],
        "cards": []
      },
      {
        "heading": "How Koott Makes Malayalam Online Counselling in Dubai Easier for You",
        "paras": [
          "At Koott, we are committed to making mental health care accessible and stress-free through Malayalam online counselling in Dubai. Our team consists of certified, experienced Malayali psychologists who are skilled in addressing a wide range of mental health issues with care and cultural understanding.",
          "Each of our online psychologists in Dubai holds advanced qualifications, including MPhil degrees and clinical licenses, ensuring that every session is guided by professionalism and empathy.",
          "With our Malayalam online counselling services, you can talk from anywhere, maintain your privacy, and choose a therapist who truly understands your journey. Whether you're dealing with anxiety, stress, or simply need to be heard, Koott is here to help."
        ],
        "cards": []
      },
      {
        "heading": "How Koott Makes Malayalam Online Counselling in Dubai Easier for You",
        "paras": [
          "At Koott, we are committed to making mental health care accessible and stress-free through Malayalam online counselling in Dubai. Our team consists of certified, experienced Malayali psychologists who are skilled in addressing a wide range of mental health issues with care and cultural understanding.",
          "Each of our online psychologists in Dubai holds advanced qualifications, including MPhil degrees and clinical licenses, ensuring that every session is guided by professionalism and empathy.",
          "With our Malayalam online counselling services, you can talk from anywhere, maintain your privacy, and choose a therapist who truly understands your journey. Whether you're dealing with anxiety, stress, or simply need to be heard, Koott is here to help."
        ],
        "cards": []
      },
      {
        "heading": "Certified Malayali Psychologists Offering Online Counselling in Dubai, UAE",
        "paras": [
          "Aswathi is an experienced Malayali psychologist with 7+ years of clinical practice. Holding an M.Phil. in General Psychology and currently pursuing a Ph.D. at Christ University, she brings academic depth and compassionate care to every session.",
          "She is fluent in Malayalam, English, and Hindi—making therapy more accessible to diverse clients in Dubai. She specializes in stress, anxiety, work stress, depression, phobias, relationship and family issues, and study skills.",
          "Looking for a trusted Malayali psychologist for online counselling in Dubai, UAE? Aswathi is here to guide you.",
          "Aswathy Sampath holds an M.Phil. in Clinical Psychology from Manipal University and brings 5+ years of experience. She provides counselling in Malayalam, English, Kannada, and Tamil.",
          "She sees therapy as a process of untangling life's mental knots—offering kind, collaborative support to help you heal, grow, and move forward.",
          "Whether you're dealing with emotional stress or deeper issues, Aswathy is ready to offer Malayalam online counselling in Dubai with empathy and care."
        ],
        "cards": [
          {
            "title": "Meet Our Top Malayali Psychologists for Online Counselling in Dubai",
            "body": "To play, press and hold the enter key. To stop, release the enter key.",
            "items": []
          }
        ]
      },
      {
        "heading": "",
        "paras": [
          "To play, press and hold the enter key. To stop, release the enter key."
        ],
        "cards": []
      },
      {
        "heading": "Benefits of Choosing Malayalam Online Counselling in Dubai, UAE",
        "paras": [
          "Privacy & Confidentiality- Your conversations are completely private and secure. Sessions with your Malayali psychologist in Dubai are protected—what you share remains confidential.",
          "Accessible Anywhere in the UAE- From Dubai to Sharjah to Abu Dhabi, you can access professional online counselling from the comfort of your home—no traffic, no waiting rooms",
          "Affordable & Cost-Effective- Online therapy saves time and money. You avoid travel expenses, and our pricing is often more affordable than traditional in-person sessions.",
          "Verified Malayali Psychologists- Get support from certified Malayali psychologists who understand your language, culture, and the unique emotional challenges of Malayalis living in the UAE.",
          "Comfort of Your Own Space- Being in a familiar environment helps you feel at ease and open up more naturally. No pressure, just a safe space for healing.",
          "Flexible Appointment Times- Choose slots that suit your routine—early mornings, evenings, or weekends. Online counselling fits your schedule, not the other way around.",
          "Consistent Support Wherever You Are- Traveling or relocating? Your therapy continues without interruption, no matter where you are in the UAE or beyond.",
          "Therapy in Malayalam- Speak your heart in your native language. Malayalam online counselling makes it easier to express emotions clearly and deeply.",
          "A Safe, Judgment-Free Space- We listen without judgment. Whether you're stressed, overwhelmed, or just need to talk, your therapist is here to support, not to label.",
          "Working with a qualified Malayali psychologist through Malayalam online counselling in Dubai, UAE, gives you culturally-sensitive care tailored to your emotional needs. Build resilience, manage stress, and live a more balanced life—starting now."
        ],
        "cards": []
      },
      {
        "heading": "Consultation",
        "paras": [
          "Connect with a verified Malayali therapist. Private, supportive sessions from the comfort of your home in Dubai. Duration: 60 minutes",
          "Get professional support and guidance from Malayali therapists to manage stress, emotions, and personal challenges—right from your home in Dubai. Duration: 60 minutes",
          "Get professional diagnosis and treatment for mental health conditions through online psychiatry right from your home in Dubai. Duration: 30 minutes",
          "Improve communication, resolve conflicts, and build a stronger emotional bond with online sessions from trusted Malayali therapists in Dubai. Duration: 1 hour and 30 minutes"
        ],
        "cards": []
      },
      {
        "heading": "Why Koott is a Trusted Malayalam Online Counselling Platform",
        "paras": [
          "At Koott, we’re more than just a Malayalam online counselling service, we're your safe space for healing, support, and emotional clarity. We know that life away from home, long work hours, and isolation can take a toll on your mind. That’s why Koott is built around you, your language, your culture, and your real struggles.",
          "Our team includes qualified Malayali psychologists, psychiatrists and counsellors who speak your language and understand your culture. Whether you’re dealing with stress, anxiety, relationship issues, mood swings, or simply need someone to talk to, Koott is here to walk with you."
        ],
        "cards": [
          {
            "title": "What Makes Koott Special?",
            "body": "",
            "items": [
              "Culturally Rooted Care: Our team includes certified Malayali psychologists, psychiatrists, and counsellors who understand your culture, background, and emotions. You won’t need to explain your world—we already get it.",
              "Private, Flexible, and Accessible: Attend confidential sessions from the comfort of your home in Dubai, Abu Dhabi, or even from abroad. Whether you're in India, the UAE, or anywhere else, your healing journey continues with us.",
              "Support Beyond Therapy: Koott is not just about solving problems. We help you grow through them—with empathy, deep listening, and professional guidance tailored to your life as a Malayali."
            ]
          }
        ]
      },
      {
        "heading": "",
        "paras": [
          "Online counselling is becoming the top choice for Malayalis in Dubai seeking flexible mental health support. With Koott’s Malayalam online counselling in Dubai, you can speak to qualified psychologists from the comfort of your home or office.",
          "Our sessions are tailored for busy professionals and families—whether during lunch breaks, late evenings, or weekends. This format ensures privacy, comfort, and reduced travel time, encouraging more open and consistent communication.",
          "Benefits of online counselling with Koott:",
          "Online therapy not only removes travel hassle but also lowers cost, making quality mental health support more accessible for Malayalis in Dubai.",
          "These hospitals provide a wide range of services—psychiatric assessments, diagnoses, therapy, emergency interventions, inpatient and outpatient care. If you or a loved one requires intensive or medical-based mental health treatment, these institutions are fully equipped to support your needs.",
          "If you're in an emergency, reach out to:",
          "These helplines are available 24/7 to assist with emotional crises, domestic concerns, and urgent mental health needs.",
          "Remember: You're not alone. Whether it’s long-term counselling with Koott or immediate assistance, help is always available in Dubai."
        ],
        "cards": [
          {
            "title": "Counselling Options for Malayalis in Dubai: Online and Offline Choices",
            "body": "Choosing the right Malayalam counselling option in Dubai can shape your therapy experience. At Koott, we offer online counselling services for Malayalis in Dubai, with a strong focus on convenience, privacy, and cultural understanding.",
            "items": [
              "Speak in Malayalam with therapists who understand your culture",
              "Flexible session times",
              "Choose from specialized psychologists",
              "Affordable and accessible therapy"
            ]
          },
          {
            "title": "Top Psychiatric Hospitals in Dubai for Mental Health Support",
            "body": "For individuals who need psychiatric support beyond therapy, Dubai offers world-class psychiatric hospitals. Facilities such as:",
            "items": [
              "American Hospital Dubai",
              "Al Zahra Hospital Dubai",
              "Rashid Hospital"
            ]
          },
          {
            "title": "Emergency Mental Health Support and Helplines in Dubai",
            "body": "At Koott, our Malayali psychologists in Dubai are here to guide you with compassion and expertise. But we also understand the need for immediate support during a mental health crisis.",
            "items": [
              "📞 Dubai Mental Health Center's Helpline: 800-4673 (800-HOPE)",
              "📞 Dubai Foundation for Women and Children: 800-111"
            ]
          },
          {
            "title": "Your Mind Deserves Rest Too. Start Malayalam Online Counselling in Dubai, UAE Today.",
            "body": "Talk to a trusted Malayali psychologist in Dubai and get the support you deserve—right from the comfort of your home. Click the button to book your session now.",
            "items": []
          }
        ]
      },
      {
        "heading": "",
        "paras": [],
        "cards": [
          {
            "title": "Your Mind Deserves Rest Too. Start Malayalam Online Counselling in Dubai, UAE Today.",
            "body": "Talk to a trusted Malayali psychologist in Dubai and get the support you deserve—right from the comfort of your home. Click the button to book your session now.",
            "items": []
          }
        ]
      },
      {
        "heading": "What People Says",
        "paras": [
          "“I used to think therapy was only for people with 'big problems.' But Koott showed me it’s for anyone who feels stuck. The mix of therapy and doctor consultation helped me understand both my thoughts and my health. I feel lighter now, more hopeful.\"",
          "\"Long hours and loneliness here in the Gulf were draining me. Koott became my weekly safe space. The best part? No travel, no awkward English, just honest conversations in Malayalam. It gave me a sense of home I was missing.\"",
          "“Depression was eating me up, but I didn’t know what it was until my therapist at Koott explained it gently in my own language. Starting therapy and taking medication changed my sleep, my energy, and even how I interact with my kids.”"
        ],
        "cards": []
      },
      {
        "heading": "",
        "paras": [
          "“I used to think therapy was only for people with 'big problems.' But Koott showed me it’s for anyone who feels stuck. The mix of therapy and doctor consultation helped me understand both my thoughts and my health. I feel lighter now, more hopeful.\"",
          "\"Long hours and loneliness here in the Gulf were draining me. Koott became my weekly safe space. The best part? No travel, no awkward English, just honest conversations in Malayalam. It gave me a sense of home I was missing.\"",
          "“Depression was eating me up, but I didn’t know what it was until my therapist at Koott explained it gently in my own language. Starting therapy and taking medication changed my sleep, my energy, and even how I interact with my kids.”"
        ],
        "cards": []
      },
      {
        "heading": "Frequently Asked Questions",
        "paras": [
          "We provide culturally-sensitive, language-friendly therapy with real professionals who understand your background. Our approach is warm, human, and deeply personal."
        ],
        "cards": [
          {
            "title": "What is Koott and how is it different from other malayalm online counselling platforms in Dubai?",
            "body": "Koott is a mental health platform led by verified Malayali psychologists offering malayalam online counselling in Dubai and other countries.",
            "items": []
          }
        ]
      }
    ]
  },
  "malayali-psychologist-in-canada": {
    "slug": "malayali-psychologist-in-canada",
    "group": "LOCATION",
    "title": "India's Trusted #1 Online Malayali Psychologist in Canada",
    "intro": "Looking for an online psychologist in Canada? Koott offers expert, culturally sensitive counseling from experienced psychologists. Start your mental health journey today!",
    "seo": {
      "title": "No1 Malayali Psychologists for Online Counselling Canada | Koott",
      "description": "Connect with a India's best malayali psychologist for online counselling in Canada. Get the affordable personilized metal health support from Koott's psychologist!",
      "image": "https://static.wixstatic.com/media/624142_ea15ab4e7437403e9f749c71a2bc90a7%7Emv2.png"
    },
    "sections": [
      {
        "heading": "Kerala's No.1 Malayali Psychologists for online counseling in Canada",
        "paras": [
          "Meet Aswathi, a compassionate psychologist with more than seven years of experience in guiding individuals toward better mental health. Currently pursuing her Ph.D. at Christ University, Bengaluru, she holds an M.Phil in General Psychology, combining academic expertise with a heartfelt approach to counseling.",
          "Fluent in Malayalam, English, and Hindi, Aswathi ensures her clients feel understood and at ease, no matter their background. She specializes in supporting individuals dealing with stress, anxiety, workplace struggles, depression, phobias, relationship challenges, family conflicts, and academic pressures.",
          "Aswathy Sampath is an experienced clinical psychologist based in Kochi, holding an M.Phil. in Clinical Psychology from Manipal University and over five years of hands-on therapy experience. Fluent in Malayalam, English, Kannada, and Tamil, she easily connects with clients from various cultural backgrounds.",
          "Aswathy views therapy as a journey of discovering and addressing life's challenges with empathy. She collaborates closely with clients to explore their thoughts and behaviors, helping them tap into their inner resilience. Her personalized, compassionate approach fosters a safe and supportive environment for healing and growth."
        ],
        "cards": [
          {
            "title": "We have got the best Malayali Psychologist from Kerala.",
            "body": "To play, press and hold the enter key. To stop, release the enter key.",
            "items": []
          }
        ]
      },
      {
        "heading": "",
        "paras": [],
        "cards": [
          {
            "title": "We have got the best Malayali Psychologist from Kerala.",
            "body": "To play, press and hold the enter key. To stop, release the enter key.",
            "items": []
          }
        ]
      },
      {
        "heading": "Overall Mental Health & Therapy for Malayalis in Canada",
        "paras": [
          "In Canada, mental health and therapy have seen a significant transformation over the years, especially among Malayalis. Earlier, many Malayalis hesitated to seek counseling due to stigma or lack of awareness. Today, the outlook has changed remarkably. Life’s pressures whether it’s job stress, family responsibilities, or adapting to life in a new country have made Malayalis in Canada realize that mental health is just as important as physical health.",
          "Seeking therapy is no longer just for those facing severe issues; it’s now a proactive step toward improving emotional well-being. Taking care of your mental health helps you handle life’s challenges, whether big or small, and leads to a more fulfilling life.",
          "Each service is tailored to meet your needs:",
          "Therapy helps you take control of your thoughts and emotions, enabling you to live a happier, more balanced life.",
          "At Koott, we aim to bridge this gap by offering high-quality online counseling at budget-friendly rates, specifically tailored for Malayalis living in Canada. Our session fees range from CAD $10 to $55, ensuring you can receive personalized and professional mental health support without financial strain.",
          "By providing affordable therapy, we make it easier for Malayalis in Canada to access compassionate, culturally relevant care from experienced psychologists. With Koott, quality mental health support is now within your reach.",
          "We make mental health care accessible and easy with online counseling, ensuring that help is just a click away."
        ],
        "cards": [
          {
            "title": "Types of Online Therapy & Counseling for Malayalis in Canada",
            "body": "Online therapy has made it easier for Malayalis in Canada to access counseling services. Whether you’re dealing with personal stress, relationship issues, or parenting challenges, online counseling provides the flexibility to connect with expert psychologists at your convenience. At Koott, we offer:",
            "items": [
              "Anxiety and Depression Counseling",
              "Individual Therapy",
              "Couples and Family Counseling",
              "Counseling for Children and Teens",
              "Individual Counseling: Perfect for overcoming stress, building resilience, and finding personal growth. It offers a one-on-one connection with a psychologist who understands your journey.",
              "Couples and Relationship Counseling: Helps couples resolve conflicts, improve communication, and strengthen their bond in a safe, supportive space.",
              "Family Therapy: Addresses issues affecting family dynamics, promoting better understanding and harmony.",
              "Counseling for Teens and Children: Helps younger individuals manage emotions, boost self-confidence, and handle challenges like school stress or peer pressure."
            ]
          },
          {
            "title": "Benefits of Getting Therapy in Canada",
            "body": "Therapy brings several benefits for Malayalis living in Canada, including:",
            "items": [
              "Improved mental and physical well-being.",
              "Better communication skills for personal and professional life.",
              "Strengthened relationships with family and friends.",
              "Practical ways to handle difficult situations.",
              "Smarter problem-solving and decision-making skills."
            ]
          },
          {
            "title": "Cost of Online Counselling in the Canada",
            "body": "In Canada, counseling services typically range from CAD $80 to $200 per session, depending on the therapist's qualifications, the type of therapy offered, and the session length. These costs can make it difficult for individuals to access affordable mental health support.",
            "items": []
          },
          {
            "title": "How Koott Makes It Easier for Malayalis in Canada",
            "body": "At Koott, we understand the unique challenges faced by Malayalis living abroad. Our team consists of trained psychologists fluent in Malayalam, offering culturally relevant and personalized counseling. Whether you’re dealing with stress, family concerns, or adapting to life in Canada, our experts provide the support you need in a language you’re comfortable with.",
            "items": []
          }
        ]
      },
      {
        "heading": "Options for Counseling in Canada",
        "paras": [
          "Choosing the right counseling option is essential for your journey to better mental health. Malayalis in Canada can choose between online and offline counseling:",
          "At Koott, we focus on your convenience, offering flexible options to suit your lifestyle.",
          "These services ensure that Malayalis in Canada have access to high-quality mental health care.",
          "If you or someone you know is in crisis and needs immediate assistance, please reach out to the following resources:",
          "For ongoing therapy and support, Koott’s online counseling services provide flexible, confidential, and culturally sensitive sessions tailored to your needs. Our team of experienced Malayali psychologists is here to support you in your mental health journey.",
          "Please note: While Koott is here to guide you and provide ongoing therapy, we do not offer immediate crisis support or emergency assistance. If you are in urgent need of help, please contact the emergency services or crisis helplines listed above.",
          "Reach out to us today for personalized therapy sessions with experienced Malayali psychologists in Canada, helping you take the first step toward mental well-being.",
          "For more information, visit our website: Koott.",
          "Mental health is a continuous journey, not a destination. With the support of experienced Malayali psychologists in Canada, you can build resilience, overcome challenges, and lead a fulfilling life.",
          "At Koott, we are here to guide you every step of the way. Whether you’re seeking individual counseling or specialized therapy, our team of professional Malayali psychologists is ready to support you.",
          "Contact us today to begin your journey toward better mental health with trusted online counseling in Canada."
        ],
        "cards": [
          {
            "title": "Online Counseling: The Convenient Choice",
            "body": "Online counseling allows you to connect with a psychologist from the comfort of your home, saving time and making it easier to fit therapy into your schedule. It also provides access to a wider pool of Malayali psychologists, ensuring you find someone who understands your needs.",
            "items": []
          },
          {
            "title": "Offline Counseling: A Personal Touch",
            "body": "For those who prefer face-to-face interaction, offline counseling is also an option. It offers direct, personal connection with therapists and can be helpful for those who value in-person communication.",
            "items": []
          },
          {
            "title": "Psychiatry Options in Canada",
            "body": "For individuals needing more specialized care, Canada offers excellent psychiatric services through hospitals and clinics. Facilities like CAMH (Centre for Addiction and Mental Health) and local psychiatric care centers across major cities provide mental health assessments, therapy, and ongoing support.",
            "items": [
              "National Emergency Services: Dial 911 for emergencies requiring police, ambulance, or fire services.",
              "Crisis Services Canada: Call 1-833-456-4566 for free, confidential support, available 24/7.",
              "Kids Help Phone: Call 1-800-668-6868 for immediate counseling and crisis support for children and teens.",
              "Text Crisis Line: Text 45645 for support via text message in times of distress."
            ]
          }
        ]
      }
    ]
  },
  "malayali-psychologist-abudhabi": {
    "slug": "malayali-psychologist-abudhabi",
    "group": "LOCATION",
    "title": "India's Trusted #1 Online Malayali Psychologist in Abu Dhabi",
    "intro": "Looking for expert online psychologists in Abu Dhabi? Koott offers personalized mental health support to help you lead a healthier life. Reach out now to start your journey.",
    "seo": {
      "title": "Malayalam Online Counselling in Abu Dhabi | Koott",
      "description": "Connect with a trusted malayali psychologist for malayalam online counselling. Get the affordable personilized metal health support from Koott!",
      "image": "https://static.wixstatic.com/media/624142_ea15ab4e7437403e9f749c71a2bc90a7%7Emv2.png"
    },
    "sections": [
      {
        "heading": "Kerala's No.1 Malayali Psychologists for online counseling in Abu Dhabi",
        "paras": [
          "Meet Aswathi, a skilled psychologist and counselor with over 7 years of experience guiding individuals on their mental health journey. Holding an M.Phil in General Psychology and currently pursuing her Ph.D. at Christ University, Bengaluru, she combines expertise with a compassionate approach.",
          "Fluent in Malayalam, English, and Hindi, Aswathi creates a welcoming space for clients from diverse backgrounds. Her areas of focus include managing stress, anxiety, work-related challenges, depression, phobias, relationship dynamics, family issues, and improving study skills.",
          "Aswathy Sampath is a licensed clinical psychologist based in Kochi, holding an M.Phil. in Clinical Psychology from Manipal University. With over 5 years of experience in therapy, she offers support in Malayalam, English, Kannada, and Tamil, making her accessible to a diverse range of clients.",
          "Aswathy views therapy as a journey of gently untangling life’s complex knots. She works collaboratively with her clients, helping them explore their thoughts and patterns while empowering them to rediscover their strengths. Her compassionate and tailored approach ensures a supportive environment for healing and growth."
        ],
        "cards": [
          {
            "title": "We have got the best Malayali Psychologist from Kerala.",
            "body": "To play, press and hold the enter key. To stop, release the enter key.",
            "items": []
          }
        ]
      },
      {
        "heading": "",
        "paras": [],
        "cards": [
          {
            "title": "We have got the best Malayali Psychologist from Kerala.",
            "body": "To play, press and hold the enter key. To stop, release the enter key.",
            "items": []
          }
        ]
      },
      {
        "heading": "Overall Mental Health and Therapy in Abu Dhabi",
        "paras": [
          "Mental health awareness has grown steadily in Abu Dhabi, especially within the Malayali community. Living in a bustling city like Abu Dhabi comes with its own set of challenges, such as work-related stress, financial responsibilities, and adjusting to a new environment while staying connected to loved ones back home in Kerala.",
          "In the past, mental health issues were rarely discussed, and many hesitated to seek therapy due to stigma. Thankfully, things are changing now. More people, including Malayalis, are realizing the importance of mental health care and turning to therapy to improve their well-being. Online counselling has become a convenient way for people to access mental health support without disrupting their busy lives.",
          "If you’re a Malayali living in Abu Dhabi, remember that you’re not alone in facing challenges like stress, anxiety, or feeling overwhelmed. Taking care of your mental health is just as important as looking after your physical health.",
          "Here’s a closer look at what we offer:",
          "At Koott, we aim to bridge this gap by offering high-quality online counseling at budget-friendly rates, specifically tailored for Malayalis in Abu Dhabi. Our session fees are designed to be accessible, ranging from AED 35 to AED 180, ensuring that everyone can receive personalized and professional mental health support without financial strain.",
          "By providing affordable therapy, we make it easier for Malayalis to access compassionate, culturally relevant care from experienced psychologists. With Koott, quality mental health support is no longer out of reach.",
          "With flexible online sessions, you can prioritize your mental health without disrupting your schedule. Our team is here to support you every step of the way, making mental health care accessible and effective."
        ],
        "cards": [
          {
            "title": "Types of Online Therapy & Counseling Provided by Malayali Psychologists in Abu Dhabi",
            "body": "In Abu Dhabi, Malayali psychologists specialize in offering online counseling services tailored to the unique needs of the Malayali community. At Koott, we provide the following types of therapy:",
            "items": [
              "Anxiety and Depression Counseling",
              "Individual Therapy",
              "Couples and Relationship Counseling",
              "Family Therapy",
              "Counseling for Teens and Children"
            ]
          },
          {
            "title": "Individual Counselling",
            "body": "This service is ideal for personal growth and addressing challenges such as job stress or adapting to a new environment. Clients can work one-on-one with experienced Malayali psychologists who understand their cultural context and provide personalized support.",
            "items": []
          },
          {
            "title": "Couples and Relationship Counselling",
            "body": "Strengthen your bond, improve communication, and resolve conflicts with your partner in a safe and supportive environment. These sessions provide tools to build healthier relationships and address common challenges faced by couples in Abu Dhabi.",
            "items": []
          },
          {
            "title": "Family Therapy",
            "body": "Family dynamics can significantly affect mental health. Malayali families in Abu Dhabi can benefit from therapy sessions that help improve communication, resolve conflicts, and foster stronger connections among family members.",
            "items": []
          },
          {
            "title": "Counseling for Teens and Children",
            "body": "Younger individuals often face academic pressures, cultural transitions, and emotional struggles. Our specialized services support teens and children in building resilience, improving self-esteem, and navigating life’s complexities.",
            "items": []
          },
          {
            "title": "Benefits of Online Counselling in Abu Dhabi",
            "body": "",
            "items": [
              "Convenience: Get support from the comfort of your home or even during a break at work.",
              "Cultural Connection: Speak with Malayali psychologists who understand your language and emotions.",
              "Privacy: Sessions are conducted in a secure, private environment.",
              "Affordable Care: At Koott, we offer high-quality counselling that fits your budget, with session fees ranging from AED 35 to AED 180."
            ]
          },
          {
            "title": "Cost of Online Counseling in Abu Dhabi",
            "body": "Counseling services in Abu Dhabi typically range from AED 300 to AED 800 per session, depending on the therapist's qualifications, the type of therapy offered, and the session length. These prices often make mental health support less accessible for individuals seeking affordable care.",
            "items": []
          },
          {
            "title": "How Koott Makes Mental Health Care Easier in Abu Dhabi",
            "body": "At Koott, we understand the unique experiences and challenges faced by Malayalis in Abu Dhabi. Our psychologists offer compassionate, personalized care tailored to your specific needs. Whether you’re dealing with stress, relationship issues, or personal growth, our services are designed to help you lead a more balanced, happier life.",
            "items": []
          }
        ]
      },
      {
        "heading": "Options of Counseling in Sharjah",
        "paras": [
          "Choosing the best type of counseling is an important step toward improving your mental health. In Abu Dhabi, both online and in-person counseling options are available to suit your personal preferences and lifestyle. At Koott, we focus on providing online mental health support, connecting you with expert Malayali psychologists who understand your unique needs and cultural background.",
          "Online Counseling: A Flexible and Convenient Option",
          "For those managing busy schedules or with limited time to travel, online counseling is an excellent choice. With Koott, you can access expert mental health care from the comfort of your home or workplace. This approach allows you to schedule sessions at times that work best for you, whether during a break or after work hours.",
          "Online therapy also provides a private and familiar space for open conversations, making it easier to express your feelings and concerns. Additionally, it gives you access to a broader selection of qualified psychologists, so you can find the right match for your specific needs. With affordable rates compared to traditional in-person therapy, online counselling is both accessible and budget-friendly for Malayalis in Abu Dhabi.",
          "Offline Counseling: In-Person Support",
          "For those who prefer face-to-face interaction, offline counselling offers the opportunity to connect with your therapist in person. Some individuals find this format helps build a stronger therapeutic bond and allows for more personal engagement.",
          "Although Koott specializes in online counselling, we acknowledge that in-person sessions may be the preferred option for some. If you’re looking for offline counseling in Abu Dhabi, we can help guide you to experienced professionals providing quality in-person support.",
          "By offering both modern and traditional counselling methods, we ensure that everyone in Abu Dhabi can access mental health care in a way that feels most comfortable for them.",
          "These options ensure that residents in Sharjah have access to world-class mental health care. Koott focuses on online counselling but can guide you if you prefer in-person therapy.",
          "If you’re in urgent need of mental health support, here’s where to reach out:",
          "For ongoing care, Koott’s online counselling services provide flexible and confidential therapy tailored to your needs.",
          "Taking the step to seek therapy in Sharjah is an act of self-care and strength, not weakness. It’s about recognizing that prioritizing your mental health can lead to a happier, more balanced life. Therapy provides the tools and guidance to overcome challenges, grow, and thrive in every aspect of life.",
          "At Koott, we make this journey easier by connecting you with experienced Malayali psychologists who offer compassionate, personalized support. Whether you’re navigating stress, anxiety, or personal growth, we’re here to help you every step of the way, ensuring that quality mental health care is accessible and comfortable for you."
        ],
        "cards": [
          {
            "title": "Psychiatric Services in Abu Dhabi",
            "body": "For those seeking offline services, Abu Dhabi has several reputed mental health facilities:",
            "items": [
              "Sheikh Khalifa Medical City (SKMC): A top provider of psychiatric and mental health services.",
              "Corniche Hospital: Known for comprehensive mental health care.",
              "Private Clinics: Several clinics in Abu Dhabi offer therapy sessions with certified professionals.",
              "Abu Dhabi Police Helpline: Dial 999 for emergency situations.",
              "National Crisis Helpline: Call 800-1717 for crisis support."
            ]
          }
        ]
      }
    ]
  },
  "malayali-psychologist-sharjah": {
    "slug": "malayali-psychologist-sharjah",
    "group": "LOCATION",
    "title": "India's Trusted #1 Online Malayali Psychologist in Sharjah",
    "intro": "Looking for expert online psychologists in Sharjah? Koott offers personalized mental health support tailored to your needs. Contact us today to begin your journey toward better well-being.",
    "seo": {
      "title": "No1 Malayalam Online Counselling in Sharjah, UAE | Koott",
      "description": "Find the best malayali psychologist for malayalam online counselling in Sharjah, UAE. Get the affordable personilized metal health support from Koott!",
      "image": "https://static.wixstatic.com/media/624142_ea15ab4e7437403e9f749c71a2bc90a7%7Emv2.png"
    },
    "sections": [
      {
        "heading": "Kerala's No.1 Malayali Psychologists for online counseling in Sharjah",
        "paras": [
          "Meet Aswathi, an experienced psychologist and counselor with over 7 years of helping people through their mental health journeys. With an M.Phil in General Psychology and currently pursuing her Ph.D. at Christ University, Bengaluru, Aswathi brings strong knowledge and understanding to her sessions. She speaks Malayalam, English, and Hindi, making her easy to connect with for a wide range of clients.",
          "Aswathi provides support for stress, anxiety, work stress, depression, phobias, relationship and family issues, and study skills. If you’re looking for a trusted malayali psychologist for online counseling in Dubai, Aswathi is here to help you every step of the way.",
          "Aswathy Sampath is a registered clinical psychologist at Kochi with an M.Phil. in Clinical Psychology from Manipal University. With over 5 years of therapy experience, she provides services in Malayalam, English, Kannada, and Tamil. She sees therapy as a process of untangling a yarn knot, where she works with clients to carefully untangle life’s difficulties together. Aswathy believes in her clients' strengths and collaborates closely to help them understand their thoughts and patterns."
        ],
        "cards": [
          {
            "title": "We have got the best Malayali Psychologist from Kerala.",
            "body": "To play, press and hold the enter key. To stop, release the enter key.",
            "items": []
          }
        ]
      },
      {
        "heading": "",
        "paras": [],
        "cards": [
          {
            "title": "We have got the best Malayali Psychologist from Kerala.",
            "body": "To play, press and hold the enter key. To stop, release the enter key.",
            "items": []
          }
        ]
      },
      {
        "heading": "Overall Mental Health & Therapy in Sharjah",
        "paras": [
          "In Sharjah, the conversation around mental health has grown significantly in recent years. As a culturally rich and diverse city, Sharjah has a vibrant Malayali community, many of whom face unique challenges related to adapting to life in the UAE. These challenges often include job-related stress, financial pressures, family responsibilities, and balancing life abroad while staying connected to loved ones in Kerala.",
          "Historically, mental health care was not widely discussed, and seeking therapy was seen as taboo. However, this mindset is changing. More residents in Sharjah, including Malayalis, are embracing mental health care as a necessary part of their overall well-being. Online counselling services, in particular, have become a popular and accessible solution, allowing individuals to prioritize their mental health without disrupting their busy schedules.",
          "In Sharjah, life moves fast, and people are often juggling work, family, and personal responsibilities. With the pressures of daily life, mental health can sometimes take a back seat. However, prioritizing your mental well-being is as important as taking care of your physical health. If you’re a Malayali living in Sharjah, you’re not alone in facing challenges like stress, anxiety, or feelings of being overwhelmed.",
          "Online counselling services in Sharjah are designed to support your mental health journey, helping you live a happier, more balanced life. Just imagine being able to talk to a Malayali psychologist who understands your language, culture, and emotions from the comfort of your home.",
          "Here’s a closer look at what we offer:",
          "This price structure allows clients to access professional support within their budget. While highly specialized psychologists may charge more, our pricing ensures that those in Sharjah can access mental health support that is effective, personalized, and affordable. At Koott, we prioritize your well-being, making professional counseling easily available to everyone.",
          "Our psychologists understand the unique challenges faced by Malayalis living in Sharjah. Whether it’s dealing with stress, navigating relationships, or managing mental health conditions, we’re here to help. With flexible online sessions, expert guidance, and a deep understanding of the Malayali experience, Koott is your trusted partner in mental health care."
        ],
        "cards": [
          {
            "title": "Types of Online Therapy & Counseling Provided by Malayali Psychologists in Sharjah",
            "body": "In Sharjah, Malayali psychologists specialize in offering online counselling services tailored to the unique needs of the Malayali community. At Koott, we provide the following types of therapy:",
            "items": [
              "Anxiety and Depression Counselling",
              "Individual Therapy",
              "Couples and Relationship Counselling",
              "Family Therapy",
              "Counselling for Teens and Children"
            ]
          },
          {
            "title": "Individual Counselling",
            "body": "This service is ideal for personal growth and tackling challenges such as job stress or adapting to a new environment. Clients can work one-on-one with experienced Malayali psychologists who understand the cultural context and offer personalized support.",
            "items": []
          },
          {
            "title": "Couples and Relationship Counselling",
            "body": "Couples counselling helps partners strengthen their bond, improve communication, and resolve conflicts. Our sessions provide a safe space for partners to understand each other’s needs better, fostering healthier relationships.",
            "items": []
          },
          {
            "title": "Family Therapy",
            "body": "Family dynamics can significantly impact mental health. In Sharjah, Malayali families can benefit from therapy sessions that address collective challenges, helping everyone communicate more effectively and resolve issues together.",
            "items": []
          },
          {
            "title": "Counseling for Teens and Children",
            "body": "Young individuals in Sharjah often face academic pressures, cultural transitions, and emotional struggles. Our specialized counseling services support them in building resilience, improving self-esteem, and navigating life’s complexities.",
            "items": []
          },
          {
            "title": "Online Counseling Services",
            "body": "Online Malayali counseling in Sharjah offers the flexibility to access expert care from the comfort of your home. With busy schedules and long commutes, this option makes therapy convenient and accessible for everyone.",
            "items": []
          },
          {
            "title": "Benefits of Online Counseling in Sharjah",
            "body": "",
            "items": [
              "Convenience: Access therapy from anywhere, whether at home or during a break at work.",
              "Cultural Connection: Speak with Malayali psychologists who understand your cultural and emotional needs.",
              "Privacy and Comfort: Engage in therapy in a secure and familiar environment, ensuring you feel at ease.",
              "Tailored Support: Receive personalized care designed to address your specific challenges, including job-related stress, financial concerns, and emotional well-being."
            ]
          },
          {
            "title": "Cost of Online Counseling in Sharjah",
            "body": "The cost of counseling services in Sharjah varies widely, typically ranging from AED 300 to AED 800 per session, depending on the therapist’s experience, type of therapy, and session duration. At Koott, we focus on making mental health care both high-quality and budget-friendly. Our services are accessible to all, with session fees ranging between AED 35 and AED 180, ensuring affordability without compromising on care.",
            "items": []
          },
          {
            "title": "How Koott Makes Mental Health Care Easier in Sharjah",
            "body": "At Koott, we are committed to providing exceptional mental health care to Malayalis in Sharjah. Our team of experienced and certified psychologists offers a compassionate and culturally informed approach to therapy.",
            "items": []
          }
        ]
      },
      {
        "heading": "Options of Counseling in Sharjah",
        "paras": [
          "Finding the best fit for your therapy journey is a crucial step toward mental wellness. In Sharjah, both online and offline counseling options are available, catering to different preferences and lifestyles. At Koott, we specialize in offering online mental health support, connecting you with expert Malayali psychologists who truly understand your needs.",
          "Online Counseling: The Convenient Choice",
          "For those with packed schedules or limited mobility, online counseling is a game-changer. With Koott, you can access professional mental health support from the comfort of your home or office, eliminating the need to travel. This format is ideal for individuals in Sharjah who value flexibility, allowing you to book sessions at times that suit your routine—be it during a lunch break or after work.",
          "Online therapy also creates a safe space for open conversations in a familiar setting, helping you feel at ease while discussing personal concerns. Moreover, this option widens the pool of psychologists available to you, enabling you to select specialists who match your unique needs. With lower costs compared to offline therapy, online counseling ensures affordable and accessible care for everyone in Sharjah.",
          "Offline Counseling: For Personal Interaction",
          "For those who feel more comfortable in a physical setting, offline counseling provides direct, personal interaction with your therapist. Meeting in person fosters a deeper sense of connection for some individuals, allowing for a more engaging therapeutic experience.",
          "While Koott primarily focuses on online counseling, we recognize the importance of personal preferences. Should you prefer face-to-face sessions, we can guide you toward experienced professionals who provide in-person support in Sharjah.",
          "These options ensure that residents in Sharjah have access to world-class mental health care.",
          "If you're seeking immediate mental health support in Sharjah, here are key resources:",
          "Sharjah Social Services Department (SSSD) offers a dedicated hotline for mental health and general crisis support. You can contact them at 800-700 for assistance.",
          "For non-urgent, ongoing mental health support, Koott offers online counseling services with expert Malayali psychologists. We provide flexible, confidential, and accessible therapy tailored to your needs. Reach out to us to begin your journey toward mental well-being.",
          "Remember, help is always available, and taking the first step to reach out is an important part of healing.",
          "Taking the step to seek therapy in Sharjah is an act of self-care and strength, not weakness. It’s about recognizing that prioritizing your mental health can lead to a happier, more balanced life. Therapy provides the tools and guidance to overcome challenges, grow, and thrive in every aspect of life.",
          "At Koott, we make this journey easier by connecting you with experienced Malayali psychologists who offer compassionate, personalized support. Whether you’re navigating stress, anxiety, or personal growth, we’re here to help you every step of the way, ensuring that quality mental health care is accessible and comfortable for you."
        ],
        "cards": [
          {
            "title": "Psychiatry Options in Sharjah",
            "body": "Sharjah is home to several reputable psychiatric facilities and clinics offering specialized care:",
            "items": [
              "Thumbay University Hospital: A leading provider of psychiatric and mental health services.",
              "Al Qassimi Hospital: Known for its comprehensive psychiatric care.",
              "Private Clinics in Sharjah: Many clinics offer personalized therapy sessions with certified professionals.",
              "Sharjah Social Services Department (SSSD) offers a dedicated hotline for mental health and general crisis support. You can contact them at 800-700 for assistance."
            ]
          }
        ]
      }
    ]
  },
  "best-online-psychologist-in-kozhikode": {
    "slug": "best-online-psychologist-in-kozhikode",
    "group": "LOCATION",
    "title": "Finding a Trusted Online Psychologist in Kozhikode",
    "intro": "Looking for an online psychologist in Kozhikode? Koott offers expert support tailored to your needs. Reach out today for personalized care on your mental health journey.",
    "seo": {
      "title": "Best Online Psychologist in Kochi | Koott",
      "description": "Find top online psychologists in Kozhikode with Koott! Affordable, expert Malayali therapy for your mental health. Begin your path to well-being today!",
      "image": "https://static.wixstatic.com/media/624142_ea15ab4e7437403e9f749c71a2bc90a7%7Emv2.png"
    },
    "sections": [
      {
        "heading": "We have got the top Psychologists for Online Counseling in Kozhikode.",
        "paras": [
          "Experience the best online counseling with top psychologists in Calicut, here to support you every step of the way.",
          "To play, press and hold the enter key. To stop, release the enter key."
        ],
        "cards": []
      },
      {
        "heading": "Overall Mental Health & Counseling in Kozhikode",
        "paras": [
          "Over the years, Kozhikode has seen a positive shift in how people view mental health and therapy. In the past, seeking therapy was often seen as a last resort, but today, more and more people in Kozhikode(Calicut) are embracing the importance of mental well-being. The pressures of modern life—be it job-related stress, family challenges, or the challenges of living away from home—have highlighted the need for mental health care. Today, mental health counseling in Kozhikode is seen as a vital part of personal development, helping individuals live happier, more balanced lives.",
          "At Koott, we are proud to be a part of this transformation. We offer professional and compassionate online counseling in Kozhikode to help you manage stress, overcome anxiety, and improve your overall mental health. We believe that everyone deserves the opportunity to feel their best, both mentally and emotionally, and that seeking professional help is a powerful step toward a healthier life.",
          "Seeking help from a certified psychologist in Kozhikode is not only about addressing mental health challenges, it’s about building resilience and developing a positive mindset. Therapy helps individuals manage difficult emotions and life situations, improving both personal and professional success.",
          "Mental health counseling in Kozhikode or Calicut is no longer just for those facing significant issues; it is now recognized as an essential tool for anyone looking to enhance their well-being. By taking care of your mental health, you’re setting the foundation for a more fulfilling life.",
          "At Koott, we offer a wide range of counseling services, ensuring that every individual in Kozhikode can find the right support for their mental health needs. Here are some of the most common types of counseling available:",
          "Each of these options is tailored to support various life challenges, making it easy to find the right type of therapy for individual needs.",
          "These counseling options are designed to support individuals and families in Kozhikode, helping them build better mental health and a balanced, fulfilling life.",
          "Therapy offers numerous benefits that can improve both your mental and physical health. Here are just a few reasons why you should consider counseling in Kozhikode:",
          "At Koott, our Experienced psychologists in Kozhikode are committed to empowering individuals by helping them regain control over their mental health and emotional well-being.",
          "At Koott, we believe that high-quality therapy should be accessible to everyone. We offer affordable counseling sessions with certified psychologists in Kozhikode, ranging from INR 749 to INR 2,499 per session. This pricing ensures that mental health care is available to people from all walks of life.",
          "Whether you're seeking individual therapy or family counseling, our prices are designed to make mental health support accessible, without compromising on quality.",
          "We offer both online and offline counseling options, ensuring that you can access professional care in a way that suits your preferences. Whether you're looking for therapy at home or prefer a face-to-face session in Kozhikode, we’re here to help."
        ],
        "cards": [
          {
            "title": "Anxiety and Depression Counseling",
            "body": "",
            "items": [
              "Individual Therapy"
            ]
          },
          {
            "title": "Individual Therapy",
            "body": "",
            "items": [
              "Couples and Family Counseling"
            ]
          },
          {
            "title": "Couples and Family Counseling",
            "body": "",
            "items": [
              "Counseling for Children and Teens"
            ]
          },
          {
            "title": "Counseling for Children and Teens",
            "body": "",
            "items": [
              "Individual Counseling: Individual counseling is ideal for those dealing with personal struggles, stress, or life transitions. Our psychologists help you develop the skills needed to tackle challenges and achieve your personal goals.",
              "Couples and Relationship Counseling: Relationship issues, whether with a partner or family, can affect your emotional health. Couples and family counseling in Kozhikode offers a safe space to improve communication, resolve conflicts, and rebuild trust.",
              "Family Therapy: Family counseling in Kozhikode improves communication, resolves conflicts, and strengthens family bonds for a healthier home environment.",
              "Counseling for Teens and Children: The pressures of school, social life, and adolescence can sometimes be overwhelming. Our psychologists in Kozhikode offer counseling tailored to the needs of children and teens, helping them build self-esteem and manage their emotions.",
              "Online Counseling Services: For those with busy schedules or those living outside Kozhikode, our online counseling services offer flexibility and convenience. You can access professional care from the comfort of your home, with flexible scheduling that fits into your life.",
              "Stress Relief: Therapy teaches you how to manage stress and reduce its impact on your life.",
              "Better Communication: Through counseling, you’ll improve your ability to communicate effectively with loved ones and colleagues.",
              "Improved Relationships: Therapy helps you understand yourself and others better, leading to healthier relationships.",
              "Resilience Building: Counseling helps you become more resilient and prepared to handle future challenges.",
              "Better Decision Making: Therapy teaches you problem-solving skills that help you make better decisions in everyday life."
            ]
          },
          {
            "title": "You’re not alone. A Malayali psychologist is here to help.",
            "body": "Talk to verified Malayali psychologists from your home. Book a session and talk to trusted Malayali psychologists—right from your living room.",
            "items": []
          },
          {
            "title": "Cost of Therapy in Kozhikode",
            "body": "Therapy in Kozhikode can vary in cost depending on the psychologist's qualifications, the type of therapy, and the length of the session. On average, therapy sessions in Kozhikode can range from INR 1,299 to INR 8,000 per session. Generally, highly qualified or specialized therapists may charge on the higher end, especially if they focus on specific therapeutic techniques or have extensive experience in the field.",
            "items": []
          },
          {
            "title": "How Koott Makes It Easy for You",
            "body": "At Koott, we understand that seeking therapy can feel daunting. That’s why we’ve made it easy for you to get the help you need. Our team of experienced psychologists in Kozhikode is here to support you every step of the way. They are trained in a variety of therapeutic techniques and have the expertise to guide you through your mental health journey.",
            "items": []
          }
        ]
      },
      {
        "heading": "",
        "paras": [],
        "cards": [
          {
            "title": "You’re not alone. A Malayali psychologist is here to help.",
            "body": "Talk to verified Malayali psychologists from your home. Book a session and talk to trusted Malayali psychologists—right from your living room.",
            "items": []
          }
        ]
      },
      {
        "heading": "Options for Counseling in Kozhikode",
        "paras": [
          "For those seeking mental health support in Kozhikode, Koott offers both online and offline counseling options, allowing individuals to choose the approach that works best for them.",
          "Online Counseling: Ideal for those with busy schedules or who prefer the comfort of home, online therapy eliminates the need for travel and offers flexible appointment times. It’s a practical and cost-effective option, with therapists able to offer lower rates due to reduced operational costs.",
          "Offline Counseling: For those who value in-person connections, face-to-face counseling provides the traditional experience of meeting with a psychologist directly. This option is perfect for those who prefer personal interaction and find it easier to connect in person.",
          "Both options are effective in helping individuals achieve their mental health goals. Koott provides customized care to suit each individual’s needs through online counseling, ensuring comprehensive support for everyone in Kozhikode.",
          "If you're seeking mental health support and guidance, our team of experienced psychologists in Kozhikode is here to assist you. We offer online counseling sessions designed to support your mental well-being through personalized therapy and thoughtful guidance, all from the comfort of your home. While we offer dedicated support through scheduled sessions, please note that immediate crisis intervention is not available through our services. For urgent situations, please reach out to emergency helplines.",
          "Therapy is no longer something to be avoided, it’s an important part of living a healthy, happy life. At Koott, we offer reliable online counseling services tailored to meet the needs of people in Kozhikode. Whether you’re facing stress, family struggles, or personal challenges, we’re here to support you through it all.",
          "Taking care of your mental health is one of the best things you can do for yourself and your loved ones. So, why wait? Begin your journey towards better mental well-being today with online counseling in Kozhikode."
        ],
        "cards": [
          {
            "title": "Psychiatric Options in Kozhikode: Hospitals",
            "body": "Kozhikode is home to several well-known psychiatric hospitals and clinics that offer complete mental health care. Institutions like Aster MIMS Hospital, Government Medical College Hospital, and Life Care Psychiatry Clinic provide a wide range of services, including mental health assessments, accurate diagnoses, therapy sessions, and crisis support. These facilities are staffed with experienced professionals who are dedicated to offering compassionate care to individuals facing mental health challenges, ensuring they receive the support they need in a safe and professional environment.",
            "items": []
          },
          {
            "title": "Mental Health Support and Helplines in Kozhikode",
            "body": "For immediate assistance, please contact the Kozhikode Mental Health Crisis Helpline at 0495-2303555 or the Kerala State Mental Health Emergency Team. These helplines are available 24/7 and are staffed by professionals who can provide urgent help and support in times of crisis. Remember, help is just a call away.",
            "items": []
          }
        ]
      }
    ]
  },
  "malayali-therapists": {
    "slug": "malayali-therapists",
    "group": "MISSING",
    "title": "Find the Malayali Therapist, Fix your Relationship with Expert Support",
    "intro": "Koott offers online Malayali therapy by professional, licensed therapists who care about your mental and emotional well-being.",
    "lines": [
      "⚡ 1000+ People Treated",
      "🤍 99% Satisfaction",
      "Get a free consultation from Clinical Psychologist"
    ],
    "actions": [
      {
        "label": "WhatsApp Now",
        "href": whatsappUrl(),
        "tone": "dark",
        "external": true
      }
    ],
    "seo": {
      "title": "Malayali Therapist for Relationship Struggles | Koott",
      "description": "Get confidential therapy in Malayalam! Book your appointment with a Koott Malayali therapist today. Start healing, feel better. Koott.in",
      "noindex": true,
      "image": "https://static.wixstatic.com/media/624142_a98de533038445ef8167c165ac13f62e~mv2.png"
    },
    "sections": [
      {
        "heading": "We have got the best Malayali therapists for you.",
        "therapists": true
      },
      {
        "heading": "Koott is Easy, Simple & Confidential",
        "blocks": [
          {
            "kind": "p",
            "text": "Our psychologists offer expert counseling that is effective, budget-friendly, and tailored to your specific needs."
          },
          {
            "kind": "numbered",
            "items": [
              {
                "title": "Today",
                "body": "Feeling a bit blue due to an undiagnosed mental health concern."
              },
              {
                "title": "In few days",
                "body": "Personalized sessions with certified Professionals to address your concerns and make gradual progress."
              },
              {
                "title": "After few sessions",
                "body": "Make some big changes, and meet the improved, new you!"
              }
            ]
          }
        ]
      },
      {
        "heading": "Begin Today",
        "blocks": [
          {
            "kind": "p",
            "text": "Reach out to a therapist now and don't let anything hold you back."
          },
          {
            "kind": "link",
            "label": "Free Assessment",
            "href": "/get-in-touch",
            "tone": "dark"
          }
        ]
      },
      {
        "heading": "What is Therapy?",
        "blocks": [
          {
            "kind": "p",
            "text": "Therapy is a collaborative process between a trained therapist and an individual, aimed at addressing psychological, emotional, and behavioral challenges. It provides a safe and confidential space for individuals to explore their thoughts, feelings, and experiences, with the support and guidance of a professional. Therapy encompasses various approaches and techniques tailored to the unique needs of each person, with the overarching goal of promoting self-awareness, personal growth, and overall mental well-being. Therapy is a process of addressing mental health challenges with the guidance of a trained professional. Koott provides convenient online access to qualified therapists, including Malayali psychologists, offering tailored support in a secure and confidential environment."
          },
          {
            "kind": "h3",
            "text": "When should you go for therapy?"
          },
          {
            "kind": "p",
            "text": "You should consider therapy when you're facing challenges or issues that impact your mental health, emotional well-being, or daily functioning. Whether you're dealing with anxiety, depression, stress, or relationship difficulties, therapy can provide valuable support. At Koott, our dedicated team of Koott listeners is here to guide you through these tough times. With our four years of experience, we're committed to helping you make the right choice for your needs. Don't hesitate to reach out – we're here to support you every step of the way."
          },
          {
            "kind": "h3",
            "text": "Why choose a Malayali therapist?"
          },
          {
            "kind": "p",
            "text": "Choosing a Malayali therapist can offer unique benefits, especially in the context of regional therapy:"
          },
          {
            "kind": "darkList",
            "items": [
              {
                "title": "Cultural Understanding:",
                "body": "Malayali therapists possess a deep understanding of the cultural nuances, traditions, and values specific to the Malayali community. This cultural insight allows them to provide therapy that is culturally sensitive and tailored to the unique experiences and challenges faced by Malayali individuals."
              },
              {
                "title": "Language Proficiency:",
                "body": "Malayali therapists are fluent in Malayalam, the native language of the Malayali community. This linguistic proficiency enables clear and effective communication, ensuring that clients can fully express themselves and understand the therapeutic process without language barriers."
              },
              {
                "title": "Relatability and Connection:",
                "body": "Malayali therapists share a common cultural background with their clients, fostering a sense of relatability and connection. Clients often find it easier to open up and establish trust with therapists who understand their cultural identity and experiences."
              },
              {
                "title": "Customized Approach:",
                "body": "Malayali therapists can incorporate cultural factors into their therapeutic approach, tailoring interventions to align with the beliefs, values, and customs of the Malayali community. This personalized approach enhances the relevance and effectiveness of therapy for Malayali individuals."
              },
              {
                "title": "Community Resources:",
                "body": "Malayali therapists may have access to community resources and networks specific to the Malayali community, facilitating additional support and referrals as needed."
              }
            ]
          },
          {
            "kind": "p",
            "text": "Ultimately, choosing a Malayali therapist can provide clients with a sense of cultural familiarity, linguistic comfort, and personalized support that enhances the effectiveness of therapy and promotes overall well-being within the Malayali community."
          },
          {
            "kind": "h3",
            "text": "How to choose a therapist?"
          },
          {
            "kind": "p",
            "text": "Starting therapy is a big step toward taking care of your mental health. But finding the right therapist can feel overwhelming. At Koott, we're here to simplify the process for you. Here's a straightforward guide to help you choose the therapist that's perfect for you."
          },
          {
            "kind": "p",
            "text": "Guide:"
          },
          {
            "kind": "darkList",
            "items": [
              {
                "title": "Identify your therapy needs and goals:",
                "body": "Take some time to think about what you want to achieve through therapy and the specific challenges you're facing. Need help, Koott listeners can help. Connect with us."
              },
              {
                "title": "Research therapists specializing in your concerns:",
                "body": "Look for therapists who have experience dealing with the issues you're struggling with, you can find the profiles here"
              },
              {
                "title": "Therapist qualifications and approach:",
                "body": "We do it, So you don't have to. All Koott therapists go through a detailed profile check along with Professional and Personal skill tests."
              },
              {
                "title": "Consider compatibility and comfort:",
                "body": "It's important to feel comfortable with your therapist, so trust your gut and choose someone you connect with."
              },
              {
                "title": "Explore accessibility options:",
                "body": "Koott offers online therapy, making it convenient to access qualified therapists from the comfort of your own home."
              },
              {
                "title": "Seek recommendations:",
                "body": "Let our experienced Koott listeners assist you. With 4 years of expertise, we're here to help you make the right choice."
              },
              {
                "title": "Schedule an initial consultation:",
                "body": "Use Koott's initial consultation feature to see if the therapist is a good fit for you and your goals."
              }
            ]
          },
          {
            "kind": "p",
            "text": "Take the first step toward better mental health today. Explore our platform and connect with qualified therapists who can support you on your journey. With Koott, finding the perfect therapist is easier than ever."
          },
          {
            "kind": "h3",
            "text": "How Koott Helps?"
          },
          {
            "kind": "p",
            "text": "Sex therapy and related concerns are quite common among many people in India, especially in regions like Kerala. Dealing with various sexual issues can sometimes bring up emotional challenges like feeling down or anxious."
          },
          {
            "kind": "p",
            "text": "But here's the good news: engaging in sex therapy can really help! When you work with a friendly and skilled sex therapist, you get valuable support and guidance to manage these challenges. They'll offer strategies to help you feel better and more confident about your sexual well-being. It's all about finding ways to improve your overall happiness and satisfaction."
          },
          {
            "kind": "h3",
            "text": "Reviewed by:"
          },
          {
            "kind": "p",
            "text": "Shuhaima Hanna Katti, Health Psychologist"
          },
          {
            "kind": "link",
            "label": "Send a message",
            "href": whatsappUrl(),
            "tone": "dark",
            "external": true
          },
          {
            "kind": "h3",
            "text": "Here are some top online Malayali Therapists👇"
          },
          {
            "kind": "h3",
            "text": "Aswathi Usha Raman, Counseling Psychologist"
          },
          {
            "kind": "p",
            "text": "Aswathi is a Counseling Psychologist and a Counselor with an M.Phil in Clinical Psychology and an ongoing Ph.D. from the prestigious Christ University, Bengaluru, and 7+ years of experience in the field of Psychology"
          },
          {
            "kind": "h3",
            "text": "Shuhaima Hanna Katti, Health Psychologist"
          },
          {
            "kind": "p",
            "text": "Shuhaima Hanna Katti is a Health Psychologist with a master's degree in Health Psychology with extensive training in Counselling Psychology from the University of Hyderabad. She has been working in different fields of mental health awareness sectors along with her studies for the past 3 years. She has gained field experience through her internships and workshops for therapy techniques. Her research area is the health and well-being of children and adolescents."
          },
          {
            "kind": "link",
            "label": "View more Malayali Therapist Here",
            "href": "/book-malayali-psychologists",
            "tone": "dark"
          }
        ]
      },
      {
        "heading": "Related Suggetions for Keralite's",
        "blocks": [
          {
            "kind": "rows",
            "label": "Related Suggetions for Keralite's",
            "items": [
              {
                "href": "/counselling-for-trauma",
                "label": "Trauma",
                "shape": "ring",
                "colour": "lime"
              },
              {
                "href": "/family-counselling",
                "label": "Family Counselling",
                "shape": "half",
                "colour": "blue"
              },
              {
                "href": "/online-couples-therapy",
                "label": "Couples Counselling",
                "shape": "star",
                "colour": "orange"
              },
              {
                "href": "/infertility-counselling",
                "label": "Infertility Counselling",
                "shape": "circle",
                "colour": "violet"
              },
              {
                "href": "/divorce-counselling",
                "label": "Divorce Counselling",
                "shape": "ring",
                "colour": "lime"
              },
              {
                "href": "/parental-counselling",
                "label": "Parental Counselling",
                "shape": "half",
                "colour": "blue"
              },
              {
                "href": "/improve-communication-skills",
                "label": "Communication",
                "shape": "star",
                "colour": "orange"
              },
              {
                "href": "/postpartum-depression-treatment",
                "label": "Postpartum Depression",
                "shape": "circle",
                "colour": "violet"
              }
            ]
          }
        ]
      },
      {
        "heading": "Thoughts After the First Session 😍",
        "blocks": [
          {
            "kind": "p",
            "text": "3 weeks ago"
          },
          {
            "kind": "p",
            "text": "Living in UK and getting access to a Malayali therapist was tough. I was recommended Koott by a colleague and from there on I was in safe hands. The Koott Listeners' support helped me get rid of the anxiety before sessions and after and the therapist was friendly and now i am healing."
          }
        ]
      },
      {
        "heading": "Frequently Asked Questions on Malayali Therapist",
        "faq": [
          {
            "q": "How can I find the right online Malayali therapist for me?",
            "a": "Koott is a platform where you can browse through profiles of experienced Malayali therapists, read their bios, and choose the one that best suits your needs. And if you need suggestions Koott Listeners are free and happy to help"
          },
          {
            "q": "Are online therapy sessions effective for Malayali individuals?",
            "a": "Yes, our online therapy sessions led by Malayali therapists are equally impactful as face-to-face meetings. With a deep cultural understanding and sensitivity towards the Malayali community, our therapists prioritize creating an environment conducive to open conversation and providing unparalleled support."
          },
          {
            "q": "What types of therapy services do Malayali therapists offer online?",
            "a": "Koott Malayali therapists offer a wide range of services, including individual therapy, couples therapy, family therapy, and more, tailored to meet the specific needs of each client. Lets talk!"
          },
          {
            "q": "How do I schedule an online therapy session with a Malayali therapist?",
            "a": "With Koott scheduling a session with a Malayali therapist is easy. Simply sign up, browse therapist profiles, and book a session at a time that works for you. Need help, Koott listeners are happy to support!"
          },
          {
            "q": "What are the benefits of choosing online therapy with Malayali therapists?",
            "a": "Opting for online therapy with Malayali therapists is a smart choice for those seeking culturally sensitive support tailored to their unique needs. Fluent in Malayalam and deeply attuned to cultural nuances, these therapists provide effective, convenient, and confidential mental health services from the comfort of your own home."
          },
          {
            "q": "Can I switch therapists if I'm not satisfied with my current one?",
            "a": "Absolutely, your comfort and satisfaction are important to us. If you feel that your current therapist isn't the right fit for you, you can easily switch to another Malayali therapist on our platform."
          }
        ]
      }
    ]
  },
  "malayali-psychologist-in-uk": {
    "slug": "malayali-psychologist-in-uk",
    "group": "LOCATION",
    "title": "India's Trusted #1 Online Malayali Psychologist in United Kindom",
    "intro": "Need expert online psychologists in the UK? Koott offers caring mental health support tailored to you. Start your journey to better well-being today!",
    "seo": {
      "title": "No1 Malayali Psychologists for Online Counselling in UK! Koott",
      "description": "Connect with a experienced malayali psychologist for online counselling in Uk. Get the affordable personilized metal health support from Koott's experienced psychologist!",
      "image": "https://static.wixstatic.com/media/624142_ea15ab4e7437403e9f749c71a2bc90a7%7Emv2.png"
    },
    "sections": [
      {
        "heading": "Kerala's No.1 Malayali Psychologists for online counseling in United Kingdom",
        "paras": [
          "Meet Aswathi, a dedicated psychologist and counselor with over seven years of experience supporting individuals in their mental health journey. Currently pursuing her Ph.D. at Christ University, Bengaluru, she also holds an M.Phil in General Psychology, blending her knowledge with a caring approach.",
          "Aswathi speaks Malayalam, English, and Hindi, ensuring comfort and understanding for clients from various backgrounds. She specializes in helping with stress, anxiety, workplace challenges, depression, phobias, relationship issues, family conflicts, and study-related difficulties.",
          "Aswathy Sampath is a skilled clinical psychologist based in Kochi, with an M.Phil. in Clinical Psychology from Manipal University and over five years of experience in providing therapy. Fluent in Malayalam, English, Kannada, and Tamil, she connects with clients from diverse backgrounds.",
          "Aswathy believes therapy is a process of unraveling life’s challenges with care and understanding. She works alongside her clients to explore their thoughts and behaviors, empowering them to uncover their inner strengths. Her compassionate and personalized approach creates a safe space for healing and personal growth."
        ],
        "cards": [
          {
            "title": "We have got the best Malayali Psychologist from Kerala.",
            "body": "To play, press and hold the enter key. To stop, release the enter key.",
            "items": []
          }
        ]
      },
      {
        "heading": "",
        "paras": [],
        "cards": [
          {
            "title": "We have got the best Malayali Psychologist from Kerala.",
            "body": "To play, press and hold the enter key. To stop, release the enter key.",
            "items": []
          }
        ]
      },
      {
        "heading": "Overall Mental Health & Therapy for Malayalis in the UK",
        "paras": [
          "In the United Kingdom, the conversation around mental health has evolved significantly over the years. For Malayalis living in the UK, adapting to a new culture, balancing work-life pressures, and maintaining connections with family back home can be overwhelming. These unique challenges make prioritizing mental well-being essential.",
          "Seeking therapy or counseling is no longer stigmatized but is now recognized as a proactive step toward achieving mental clarity and happiness. The Malayali community in the UK has increasingly embraced counseling as a valuable tool for personal growth and mental health care. With online platforms, accessing expert Malayali psychologists in the UK has become more convenient, offering the same quality of care while bridging the cultural and linguistic gap.",
          "Each counseling option is customized to ensure clients receive the care they need for a healthier and more fulfilling life.",
          "Online counselling is particularly helpful for individuals with busy schedules, mobility issues, or those living in remote areas of the UK. It’s a reliable and accessible way to prioritize mental health without disrupting daily life.",
          "At Koott, we aim to bridge this gap by offering high-quality online counseling at budget-friendly rates, specifically tailored for Malayalis living in the UK. Our session fees are designed to be accessible, ranging from £8 to £45 ensuring that you can receive personalized and professional mental health support without financial strain.",
          "By providing affordable therapy, we make it easier for Malayalis in the UK to access compassionate, culturally relevant care from experienced psychologists. With Koott, quality mental health support is now within your reach."
        ],
        "cards": [
          {
            "title": "Types of Therapy Offered by Malayali Psychologists in the UK",
            "body": "Malayali psychologists in the UK offer specialized therapy services tailored to address diverse mental health needs. At Koott, we provide:",
            "items": []
          },
          {
            "title": "Anxiety and Depression Counseling",
            "body": "Address feelings of worry, sadness, or hopelessness through expert guidance.",
            "items": []
          },
          {
            "title": "Individual Therapy",
            "body": "Designed to help manage stress, navigate life transitions, and enhance personal growth.",
            "items": []
          },
          {
            "title": "Couples and Family Counseling",
            "body": "Strengthen relationships and improve communication with tailored sessions for partners and families.",
            "items": []
          },
          {
            "title": "Counseling for Children and Teens",
            "body": "Specialized support for younger individuals dealing with academic pressure, social anxiety, and self-esteem issues.",
            "items": []
          },
          {
            "title": "Benefits of Online Counselling in UK",
            "body": "Accessing therapy from a Malayali psychologist in the UK offers unique benefits:",
            "items": [
              "Cultural Understanding: Malayali psychologists understand the specific challenges faced by the Malayali diaspora, such as cultural identity struggles, homesickness, and family expectations.",
              "Language Comfort: Sessions can be conducted in Malayalam, ensuring clarity and emotional connection.",
              "Convenience: With online counseling, you can receive therapy from the comfort of your home, saving time and offering flexibility.",
              "Ease of Access: Eliminate the hassle of travel; attend sessions from anywhere in the UK.",
              "Affordability: Online therapy is often more cost-effective than in-person sessions.",
              "Privacy and Comfort: Speak openly from the safety of your home.",
              "Personalized Support: Work with qualified Malayali psychologists who understand your needs and concerns."
            ]
          },
          {
            "title": "Cost of Online Counseling in the UK",
            "body": "In the UK, counseling services typically range from £40 to £100 per session, depending on the therapist's qualifications, the type of therapy offered, and the session length. These costs can make accessing mental health support challenging for individuals seeking affordable care.",
            "items": []
          },
          {
            "title": "How Koott Supports Mental Health for Malayalis in the UK",
            "body": "At Koott, we are committed to providing culturally sensitive and effective mental health care. Our team of experienced Malayali psychologists is dedicated to supporting the mental well-being of Malayalis across the UK.",
            "items": []
          },
          {
            "title": "Why Choose Us?",
            "body": "Whether you’re dealing with stress, anxiety, relationship challenges, or parenting issues, our psychologists are here to help you regain control of your mental health.",
            "items": [
              "All therapists are highly qualified with clinical certifications.",
              "Sessions are conducted in Malayalam, ensuring a personal and relatable experience.",
              "We offer flexible scheduling to accommodate your lifestyle."
            ]
          }
        ]
      },
      {
        "heading": "Options for Counseling in the UK",
        "paras": [
          "When considering mental health support, you can choose between online or in-person counseling. For Malayalis in the UK, online counseling has become the preferred option due to its flexibility and accessibility.",
          "Both options are effective, and the choice depends on your personal comfort and needs.",
          "These institutions provide comprehensive assessments, therapy, and medication management to address complex mental health challenges.",
          "If you or someone you know is in crisis and needs immediate assistance, please reach out to the following resources:",
          "For ongoing therapy and support, Koott’s online counseling services provide flexible, confidential, and culturally sensitive sessions tailored to your needs.",
          "Please note: While we are here to guide you on your mental health journey, Koott does not provide immediate crisis support or emergency assistance. If you are in an urgent situation, please contact the emergency services or a crisis helpline listed above.",
          "Reach out to us for personalized therapy sessions with experienced Malayali psychologists in the UK, helping you take the first step toward mental well-being.",
          "Mental health is a journey, not a destination. With the support of experienced Malayali psychologists in the UK, you can build resilience, overcome challenges, and lead a fulfilling life.",
          "At Koott, we are here to guide you every step of the way. Whether you’re looking for individual counseling or specialized therapy, our team is ready to help.",
          "Contact us today to begin your journey toward better mental health."
        ],
        "cards": [
          {
            "title": "Online Counseling: The Convenient Choice",
            "body": "With online therapy, you can:",
            "items": [
              "Connect with Malayali psychologists from anywhere in the UK.",
              "Schedule sessions that fit your busy lifestyle.",
              "Save time and effort by eliminating travel requirements."
            ]
          },
          {
            "title": "Offline Counseling: A Personal Approach",
            "body": "For those who prefer face-to-face interaction, in-person sessions are also available at select locations.",
            "items": []
          },
          {
            "title": "Psychiatry Options in the UK",
            "body": "For those who require psychiatric care, the UK offers a range of services, including private clinics and NHS-supported facilities. Some of the leading mental health hospitals in the UK include:",
            "items": [
              "Maudsley Hospital (London): Renowned for psychiatric care and research.",
              "Priory Group Clinics: Specialized mental health services across the UK.",
              "The Tavistock and Portman NHS Foundation Trust: Offers therapy and psychiatric support.",
              "National Emergency Services: Dial 999 for emergencies requiring police, ambulance, or fire services.",
              "Samaritans: Call 116 123 for free and confidential support, available 24/7.",
              "NHS Mental Health Crisis Helpline: Contact 111 for urgent mental health support and advice."
            ]
          }
        ]
      }
    ]
  },
  "online-counseling-in-kerala": {
    "slug": "online-counseling-in-kerala",
    "group": "LOCATION",
    "title": "We got the #1 Malayali Online Counselling for you!",
    "intro": "\"Koott’s support has meant the world to me. I can’t thank them enough—they truly changed my life!\" – Devika Nair",
    "seo": {
      "title": "No 1 Online Counselling in Kerala | Malayali Psychologist",
      "description": "Koott is trusted online counseling platform in kerala, offering expert support from Malayali Psychologists from kerala with 80% client satisfaction and proven results.",
      "image": "https://static.wixstatic.com/media/624142_ea15ab4e7437403e9f749c71a2bc90a7%7Emv2.png"
    },
    "sections": [
      {
        "heading": "We got the #1 Malayali Online Counselling for you!",
        "paras": [],
        "cards": [
          {
            "title": "Hey, How are you?",
            "body": "Happy Clients",
            "items": []
          }
        ]
      },
      {
        "heading": "We got the #1 Malayali Online Counselling for you!",
        "paras": [
          "\"Koott’s support has meant the world to me. I can’t thank them enough—they truly changed my life!\" – Devika Nair"
        ],
        "cards": [
          {
            "title": "Hey, How are you?",
            "body": "Happy Clients",
            "items": []
          }
        ]
      },
      {
        "heading": "",
        "paras": [],
        "cards": [
          {
            "title": "Individual",
            "body": "Therapy for me",
            "items": []
          },
          {
            "title": "Teens",
            "body": "For Age 13-17",
            "items": []
          },
          {
            "title": "Couples",
            "body": "Therapy for us",
            "items": []
          }
        ]
      },
      {
        "heading": "Koott provides expert online counselling with dedicated Malayali psychologists and counselors.",
        "paras": [
          "At Koott, we’re committed to offering easy-to-access online counselling for anyone looking for mental health support from home. In today’s fast-moving world, mental health can often be overlooked, but with Koott’s skilled Malayali counselors, you can find the help you need easily and without any obstacles.",
          "Whether you’re facing stress, anxiety, or relationship struggles, our online counseling is designed just for you. Don’t wait—book a session today to begin your journey toward healing and a better tomorrow.!"
        ],
        "cards": []
      },
      {
        "heading": "Your trusted Malayali counselors are ready to support you through online counselling.",
        "paras": [
          "We pick the best professionals based on their skills and qualifications to make sure they genuinely understand and support you.",
          "To play, press and hold the enter key. To stop, release the enter key.",
          "Receive personal online counselling with Koott's caring Malayali counselors. Our expert team provides affordable, effective mental health support that meets your needs, all from the comfort of home. Discover compassionate care to support your well-being journey.",
          "Feeling a bit low due to a mental health issue that hasn't been diagnosed yet.",
          "Get help from certified professionals in personalized sessions, designed to address your concerns and support your progress.",
          "Make some big changes, and meet the improved, new you!"
        ],
        "cards": []
      },
      {
        "heading": "Your trusted Malayali counselors are ready to support you through online counselling.",
        "paras": [
          "We pick the best professionals based on their skills and qualifications to make sure they genuinely understand and support you.",
          "To play, press and hold the enter key. To stop, release the enter key."
        ],
        "cards": []
      },
      {
        "heading": "Koott is Experienced, Affordable & Confidential",
        "paras": [
          "Receive personal online counselling with Koott's caring Malayali counselors. Our expert team provides affordable, effective mental health support that meets your needs, all from the comfort of home. Discover compassionate care to support your well-being journey.",
          "Feeling a bit low due to a mental health issue that hasn't been diagnosed yet.",
          "Get help from certified professionals in personalized sessions, designed to address your concerns and support your progress.",
          "Make some big changes, and meet the improved, new you!"
        ],
        "cards": []
      },
      {
        "heading": "Trusted Malayalam Online Counselling in Kerala",
        "paras": [
          "Whether you’re a child, an individual, or a couple, we’re here to support you! Our skilled online psychologists in Kerala are ready to help with any issue you face. With our reliable online counselling and affordable rates, there’s no need to wait.",
          "You can pick the therapist who suits you best, making sure your online counselling experience is both comfortable and personal.",
          "We provide affordable pricing choices so that everyone can access online counselling without losing quality.",
          "Our team is made up of skilled and experienced professionals who are committed to helping you tackle life's challenges through online counselling.",
          "Your privacy matters to us. We use secure platforms to keep your online counselling sessions safe and private."
        ],
        "cards": []
      },
      {
        "heading": "",
        "paras": [
          "Psychotherapy involves talking with a trained therapist to help you work through emotional challenges and improve your mental health by providing support and practical coping strategies. Duration: 60 minutes",
          "Online counseling offers help and guidance to people or groups, assisting them in tackling personal challenges and enhancing their emotional health. Duration: 60 minutes",
          "Psychiatry diagnoses and treats mental health disorders with medication and therapy, including online counselling for easy access. Duration: 30 minutes"
        ],
        "cards": []
      },
      {
        "heading": "Teen Depression: Signs, Causes, and How Parents Can Help",
        "paras": [
          "Support your loved ones by giving them the gift of mental health care through our online counseling services."
        ],
        "cards": []
      },
      {
        "heading": "Teen Depression: Signs, Causes, and How Parents Can Help",
        "paras": [
          "Support your loved ones by giving them the gift of mental health care through our online counseling services."
        ],
        "cards": []
      }
    ]
  },
  "online-malayali-psychologist-bangalore": {
    "slug": "online-malayali-psychologist-bangalore",
    "group": "LOCATION",
    "title": "Finding a Trusted Online Malayali Psychologist in Bangalore",
    "intro": "Searching for the best online psychologist in Bangalore? Let Koott help you find the right match. From specialties and experience to approach, we consider what matters most to you. Reach out to us for personalized support on your mental health journey.",
    "seo": {
      "title": "Top Malayali Psychologists for Online Counseling in Bangalore | Koott",
      "description": "Get affordable online therapy with expert Malayali psychologists in Bangalore. Personalized counseling in Malayalam. Start your mental health journey today with Koott.",
      "image": "https://static.wixstatic.com/media/624142_ea15ab4e7437403e9f749c71a2bc90a7%7Emv2.png"
    },
    "sections": [
      {
        "heading": "Get top malayali psychologists for online counseling in Bangalore for you.",
        "paras": [
          "Meet Aswathi, an experienced psychologist and counselor with over 7 years of helping people through their mental health journeys. With an M.Phil in General Psychology and currently pursuing her Ph.D. at Christ University, Bengaluru, Aswathi brings strong knowledge and understanding to her sessions. She speaks Malayalam, English, and Hindi, making her easy to connect with for a wide range of clients.",
          "Aswathi provides support for stress, anxiety, work stress, depression, phobias, relationship and family issues, and study skills. If you’re looking for a trusted psychologist for online counseling in Kerala and Bangalore, Aswathi is here to help you every step of the way."
        ],
        "cards": []
      },
      {
        "heading": "We have got the Best Online Psychologist in Bangalore.",
        "paras": [
          "To play, press and hold the enter key. To stop, release the enter key."
        ],
        "cards": []
      },
      {
        "heading": "We have got the Best Online Psychologist in Bangalore.",
        "paras": [
          "To play, press and hold the enter key. To stop, release the enter key."
        ],
        "cards": []
      },
      {
        "heading": "Overall Mental Health & Therapy in Bangalore",
        "paras": [
          "In Bangalore, the understanding and acceptance of therapy have evolved significantly in recent years. Just a decade ago, mental health counseling wasn’t as widely discussed, and there were misconceptions about its value. Today, more people in Bangalore are prioritizing their mental well-being, recognizing the importance of mental health in achieving a balanced and fulfilling life. With the city’s high-paced lifestyle—often marked by job stress, family demands, and the challenges of urban living—taking care of mental health is essential. For many, counseling in Bangalore has become a proactive way to manage stress and ensure a positive outlook.",
          "Seeking support from an online psychologist in Bangalore is now seen as an empowered, self-aware choice. Therapy provides practical ways to handle stress, build resilience, and cultivate a healthier mindset. Today, therapy in Bangalore is embraced as an integral part of self-care, signaling that mental health is a priority for personal and professional success.",
          "In Bangalore, diverse online counseling options are available to support various mental health needs. At Koott, we’re dedicated to providing therapy tailored to individual challenges and life goals, including:",
          "Each option is designed to address specific issues, making it easy to find the right type of support.",
          "Individual Counseling: For personal growth, stress management, and adapting to change, individual therapy offers a personalized approach. Sessions with a licensed psychologist in Bangalore provide focused support for building resilience.",
          "Couples and Relationship Counseling: Designed for couples aiming to enhance communication, resolve conflicts, and rebuild trust. Relationship counseling sessions offer a safe environment for meaningful discussions, helping partners foster healthier connections.",
          "Family Therapy: When family dynamics impact personal well-being, family therapy offers collective support. Guided by therapists, families work together to improve communication and foster understanding.",
          "Counseling for Teens and Children: This specialized therapy helps young people navigate issues like school stress, self-esteem, and social challenges. Counseling for kids and teens aims to build their confidence, emotional management skills, and resilience.",
          "Online Counseling Services: For those balancing busy schedules or living outside Bangalore, our online counseling option provides the flexibility to connect with a qualified psychologist in Bangalore from the comfort of your home. This option allows clients to schedule sessions at convenient times, making mental health support more accessible and practical.",
          "Each counseling approach offered in Bangalore is crafted to empower individuals and families with the tools needed for a balanced, fulfilling life.",
          "Getting therapy from a certified psychologist in Bangalore provides support for achieving personal growth and emotional wellness.",
          "Our commitment to accessibility means offering budget-friendly counseling options to accommodate a range of needs, ensuring that financial concerns don’t stand in the way of mental wellness.",
          "At Koott, we make quality mental health care accessible and affordable. We believe that therapy in Kochi should be within reach for everyone, regardless of financial circumstances. Our services are thoughtfully designed to be budget-friendly, so you can focus on your well-being without added stress. By offering effective, high-quality counseling that fits different budgets, we’re here to support you every step of the way.",
          "At Koott, we understand the importance of mental health support and are committed to making quality care accessible. Our team includes skilled and compassionate psychologists in Bangalore, each holding the necessary certifications and experience, such as MPhil and other clinical qualifications. They are well-versed in addressing a wide range of mental health issues, ensuring you get the support you need.",
          "You can trust that our psychologists in Bangalore bring both expertise and empathy to their practice. Whether you want to manage stress, navigate personal challenges, or simply talk about your feelings, our experts are here to guide you. At Koott, we believe that everyone deserves access to mental health care, and we’re here to make that happen."
        ],
        "cards": [
          {
            "title": "Benefits of Getting Therapy in Bangalore",
            "body": "Therapy in Bangalore offers numerous benefits for mental well-being, including:",
            "items": [
              "Improving mental and physical health.",
              "Learning effective communication, making interactions easier.",
              "Strengthening relationships with family and friends.",
              "Building better coping skills for handling life’s challenges.",
              "Developing problem-solving skills for smart decision-making.",
              "Gaining clarity and direction, helping to regain control over thoughts and emotions."
            ]
          },
          {
            "title": "You deserve peace too. Malayalam Online Therapy for You in Bangalore.",
            "body": "Experience therapy that feels familiar. Connect with a psychologist who speaks your language and understands your culture.",
            "items": []
          },
          {
            "title": "Cost of Counseling or Therapy in Bangalore",
            "body": "The cost of therapy in Bangalore varies based on factors like the therapist’s qualifications, session duration, and therapy type. On average, therapy sessions can range from INR 1,000 to INR 8,000. At Koott, we aim to make high-quality counseling affordable, with sessions priced between INR 800 and INR 2,500.",
            "items": []
          }
        ]
      },
      {
        "heading": "",
        "paras": [],
        "cards": [
          {
            "title": "You deserve peace too. Malayalam Online Therapy for You in Bangalore.",
            "body": "Experience therapy that feels familiar. Connect with a psychologist who speaks your language and understands your culture.",
            "items": []
          }
        ]
      },
      {
        "heading": "Options of Counseling in Bangalore",
        "paras": [
          "In Bangalore, clients can choose between online and offline counseling options to suit their preferences and schedules. Each option has unique benefits, offering flexible support tailored to individual needs.",
          "Online Counseling: The Convenient Choice",
          "Online counseling offers unmatched convenience, allowing clients to connect with a psychologist in Bangalore from the comfort of their own space. This approach is ideal for those with busy schedules, mobility challenges, or anxiety about in-person sessions. Online therapy sessions can be scheduled at flexible times, making it easier to prioritize mental health within a hectic lifestyle. Additionally, clients can access a broader network of psychologists, including specialists not available locally.",
          "Offline Counseling: For Personal Interaction",
          "For those who prefer in-person sessions, offline counseling in Bangalore is also available. Meeting face-to-face with a psychologist can create a comforting, personal connection that some clients find valuable. Both online and offline options allow individuals to receive professional support and guidance based on their needs.",
          "At Koott, we ensure that whether you choose online or offline counseling, you’ll find compassionate, knowledgeable psychologists ready to support your mental wellness journey.",
          "Bangalore’s diverse psychiatric options make it possible for individuals to choose the level of care that best meets their mental health needs, with hospitals and clinics staffed by knowledgeable professionals who prioritize effective and compassionate care.",
          "For immediate support, you can contact the Karnataka Mental Health Helpline at 104 or the NIMHANS (National Institute of Mental Health and Neurosciences) Crisis Helpline at 080-46110007. Both helplines are available 24/7, providing professional assistance to those in need of urgent mental health support in Bangalore.",
          "Choosing therapy in Bangalore is a courageous step toward personal growth. Seeking support isn’t a sign of weakness; it’s a commitment to well-being and self-improvement. Acknowledging when help is needed is essential for a healthier life.",
          "At Koott, we connect individuals with experienced psychologists in Bangalore, making quality mental health support accessible. We’re here to ensure that reaching out for help is both easy and meaningful, supporting you every step of the way."
        ],
        "cards": [
          {
            "title": "Psychiatric Support in Bangalore: Hospitals",
            "body": "Bangalore offers a wide range of options for psychiatric support, from private clinics to hospitals with specialized mental health services. Some notable hospitals providing psychiatric care include NIMHANS, Manipal Hospital, and Aster CMI Hospital. These facilities provide comprehensive mental health services, from assessments and therapy to emergency interventions, ensuring individuals get the care they need.",
            "items": [
              "Top Psychiatric Hospitals in Bangalore: Facilities like NIMHANS and St. John’s Medical College Hospital offer advanced care for severe mental health conditions, including emergency services, inpatient care, and specialized programs led by experienced mental health professionals."
            ]
          },
          {
            "title": "Mental Health Support in Bangalore",
            "body": "If you’re in need of support, our dedicated team of psychologists in Bangalore is here to help you navigate tough times. Your well-being is our priority, and we’re here to provide guidance whenever needed. For those in crisis, please contact our helpline at " + SUPPORT_PHONE + ", or reach out to local mental health hotlines for 24/7 assistance.",
            "items": []
          }
        ]
      }
    ]
  },
  "best-psychologist-in-kochi": {
    "slug": "best-psychologist-in-kochi",
    "group": "LOCATION",
    "title": "Online Psychologist in Kochi: Find The Right Therapist For Your Needs",
    "intro": "Looking for the best online psychologist in Kochi? Let Koott be your guide. Consider specialties, experience, and approach. Contact us for personalized guidance on your mental health journey.",
    "seo": {
      "title": "Kerala's Top Online Psychologist in Kochi | Koott",
      "description": "Find top online psychologists in Kochi with Koott! Affordable, expert Malayali therapy for your mental health and well-being. Get started today!",
      "image": "https://static.wixstatic.com/media/624142_ea15ab4e7437403e9f749c71a2bc90a7%7Emv2.png"
    },
    "sections": [
      {
        "heading": "We have got the best Psychologist for your online counselling in Kochi.",
        "paras": [
          "Aswathy Sampath is a registered clinical psychologist at Kochi with an M.Phil. in Clinical Psychology from Manipal University. With over 5 years of therapy experience, she provides services in Malayalam, English, Kannada, and Tamil. She sees therapy as a process of untangling a yarn knot, where she works with clients to carefully untangle life’s difficulties together. Aswathy believes in her clients' strengths and collaborates closely to help them understand their thoughts and patterns."
        ],
        "cards": []
      },
      {
        "heading": "Talk to someone who understands what you’re going through.",
        "paras": [
          "We made it easy for you to choose.",
          "Chief Consultant Psychologist | PhD",
          "M Phil & PhD scholar & university topper, Specializes in individual therapy, relationship therapy, and complex disorders. led 20+ impactful workshops.",
          "A trained therapist with 3+ years experience in relationship and family therapy, supporting stress, anxiety, and ADHD in a safe, supportive space.",
          "September 8 (06:00) (07:00) (13:00)",
          "Hiba supports stress, anxiety, self-esteem, and relationship concerns with a warm, client-focused approach that helps clients feel safe and heard.",
          "A CBT-trained psychologist offering compassionate, client-centred support for anxiety, stress, and self-esteem through structured therapy sessions",
          "Tomorrow (14:00) (15:00) (16:00)"
        ],
        "cards": []
      },
      {
        "heading": "Overall Mental Health & Therapy in Kochi.",
        "paras": [
          "In Kochi, the perception of therapy has changed significantly over the past decade. Around 2010, few people considered seeking counseling services, and there was still a strong stigma around mental health care. However, today, the mindset is shifting, and more people in Kochi are prioritizing their mental well-being. The demands of life—job stress, family responsibilities, or working abroad—have made it clear that taking care of mental health is essential. Many now realize that a healthy mind is crucial for both success and personal happiness. Counseling in Kochi is no longer seen as just for those with severe mental health issues but is widely recognized as a proactive step toward a balanced and fulfilling life.",
          "Seeking help from a professional psychologist in Kochi is a sign of self-awareness and strength. Therapy provides practical tools for managing stress and helps individuals develop resilience, essential for achieving success. It’s not only about tackling mental health challenges but also about building a positive mindset. In Kochi, therapy is now a valued part of self-care, showing that mental health is a priority for personal and professional growth.",
          "In Kochi, various counseling options cater to different mental health needs, helping individuals overcome specific challenges and work toward their well-being. Choosing the right counseling approach is crucial, as each type addresses particular concerns effectively. At Koott, we offer:",
          "Anxiety and Depression Counseling",
          "Counseling for Children and Teens",
          "Each type of counseling is designed to help with specific challenges, making it easy to find the right support for your needs.",
          "Individual Counseling: Ideal for personal growth, managing stress, and coping with life changes. This approach allows clients to work one-on-one with a licensed psychologist in Kochi, focusing on their unique journey and developing resilience.",
          "Couples and Relationship Counseling: Designed to help couples and partners improve communication, resolve conflicts, and rebuild trust. Counseling sessions provide a safe space to understand each other better and nurture healthier relationships.",
          "Family Therapy: When family dynamics affect personal well-being, family counseling offers a solution by addressing issues collectively. By involving family members, therapists guide everyone toward improved communication and understanding.",
          "Counseling for Teens and Children: This specialized counseling addresses issues like school stress, self-esteem, and behavioral challenges. The aim is to support young minds in building confidence, managing emotions, and developing healthy coping strategies.",
          "Online Counseling Services: For those with busy schedules or living outside Kochi, our online counseling in Kochi offers flexibility. With online counseling, clients receive the same expert care from the comfort of their homes, making therapy more accessible and convenient.",
          "Each counseling option in Kochi is tailored to help individuals and families strengthen mental health, providing valuable support for a balanced and fulfilling life.",
          "There are many useful benefits of getting therapy in Kochi that include:",
          "Therapy helps you feel mentally and physically better overall.",
          "Therapists teach you how to communicate better, making it easier to talk with others.",
          "Therapy can help improve your relationships with family and friends by helping you understand each other better.",
          "You’ll learn ways to handle different issues and tough situations better.",
          "Therapy teaches you how to think about and solve problems in a smart way.",
          "With therapy, you’ll become better at making decisions that are right for you.",
          "Getting therapy from a certified psychologist in Kochi helps you to develop a vision of life, helping you take back control of your thoughts and emotions.",
          "This range reflects the diverse qualifications and specializations of therapists available in Kochi. Highly experienced psychologists or those specializing in certain therapeutic techniques may charge more, while newer practitioners might offer lower rates to build their clientele.",
          "At Koott, we strive to provide affordable mental health care without compromising on quality. Our services are designed to be budget-friendly, making therapy in Kochi accessible to a wider audience. We understand that financial considerations can be a barrier for some individuals, which is why we focus on providing efficient, high-quality counseling options that meet various budgetary needs.",
          "You can trust that our psychologists in Kochi are not just qualified but also caring and understanding. Whether you need to talk about your feelings, cope with stress, or overcome challenges, our experts are here for you. At Koott, we believe everyone deserves access to quality mental health care, and we’re committed to making that happen!"
        ],
        "cards": [
          {
            "title": "Malayalam Online Therapy for You in Kochi.",
            "body": "Speak to a verified Malayali psychologist from anywhere in the kochi—comfortably, in your language, at your pace.",
            "items": []
          },
          {
            "title": "Cost of Counseling or Therapy in Kochi",
            "body": "The cost of therapy in Kochi can range widely, from INR 1,299 to as high as INR 8,000 per session. This variation depends on factors like the therapist’s qualifications, type of therapy, and session length. At Koott, we prioritize affordability, ensuring high-quality care from certified professionals at prices between INR 749 and INR 2,499 per session.",
            "items": []
          },
          {
            "title": "How Koott Makes It Easier For You.",
            "body": "At Koott, we know mental health care is important, and we strive to make it easy for you to get help. Our team consists of highly trained clinical and consultant psychologists in Kochi with the right experience and certifications, like MPhil degrees and clinical certificates. They are skilled at addressing various mental health issues and providing the support you need.",
            "items": []
          }
        ]
      },
      {
        "heading": "",
        "paras": [],
        "cards": [
          {
            "title": "Malayalam Online Therapy for You in Kochi.",
            "body": "Speak to a verified Malayali psychologist from anywhere in the kochi—comfortably, in your language, at your pace.",
            "items": []
          }
        ]
      },
      {
        "heading": "Options of Counseling in Kochi",
        "paras": [
          "When it comes to seeking help for mental health issues, choosing the right counseling format can significantly impact your experience and progress. In Kochi, both online counseling and offline counseling options are available to cater to diverse needs, but online counseling often stands out due to its numerous advantages.",
          "Online counseling offers unparalleled convenience and flexibility, making it a preferred choice for many individuals in Kochi or Ernakulam. You can connect with a psychologist in Kochi from the comfort of your home, eliminating the need for travel and making it easier for those with busy schedules or mobility challenges to access support. Online sessions also provide greater flexibility in scheduling, allowing you to choose a time that works best for you—whether it’s during lunch breaks, after work, or on weekends—making it easier to prioritize your mental health. Engaging in therapy from a familiar environment can help reduce anxiety and create a safe, comfortable space, enhancing your overall therapy experience.",
          "Additionally, online counseling gives you access to a broader selection of psychologists in Kochi, allowing you to find a professional who best fits your needs, including specialists who may not be available locally. Furthermore, online counseling is often more affordable than traditional in-person sessions, as therapists can offer competitive pricing due to lower overhead costs, making mental health support more accessible for everyone.",
          "Regardless of your choice, both online and offline counseling can effectively support your mental health journey. At Koott, we aim to provide comprehensive care tailored to your needs, ensuring you receive the support necessary for personal growth and well-being. Whether you opt for the convenience of online sessions or the personal connection of in-person therapy, taking the step to seek help is a powerful move toward a healthier, happier life.",
          "Kochi offers a range of options for psychiatric care, including some of the best hospitals and private clinics in the region. These facilities provide comprehensive services, including mental health assessments, diagnosis, therapy, and ongoing support, ensuring that individuals receive the care they need.",
          "With these options, individuals in Kochi can choose the level of psychiatric care that best suits their needs. Both hospitals and clinics provide access to experienced psychiatrists in Kochi and modern facilities, ensuring effective and compassionate mental health care.",
          "For immediate support, you can also contact the Kerala State Mental Health Emergency Team at 0471-2552056 or the Kochi Crisis Helpline. These helplines are available 24/7, offering professional assistance for those in crisis.",
          "Conclusion Opting for therapy in Kochi is a display of strength and resilience. It's not a sign of weakness but rather a brave choice towards self-betterment. Recognizing the need for help and addressing underlying issues is vital. Koott has been providing accessible therapy services for years, connecting people with the best Psychologists in Kochi. We’re committed to supporting mental health and believe in the importance of reaching out for help when it’s needed."
        ],
        "cards": [
          {
            "title": "Offline Counseling: A Direct Approach:",
            "body": "While online counseling offers many advantages, some individuals may prefer the personal touch of offline therapy. If you feel more comfortable meeting face-to-face with a psychologist in Kochi, offline counseling is readily available. This option allows for direct interaction and can be beneficial for those who prefer traditional methods of communication and connection.",
            "items": [
              "Psychiatric Hospitals in Kochi: For individuals requiring in-depth support, hospitals such as Rajagiri Hospital, Aster Medcity, and Lourdes Hospital provide specialized psychiatric services. These hospitals offer intensive care with experienced mental health teams, providing emergency services, inpatient care, and specialized therapy programs, making them ideal for those seeking structured support for severe mental health conditions."
            ]
          },
          {
            "title": "Mental Health Support in Kochi",
            "body": "If you find yourself in a crisis or needing assistance, our dedicated mental health team in Kochi is here to help you navigate through tough times. Your well-being is our priority, and we encourage you to reach out. Whether you have questions or need support, please don’t hesitate to contact us at " + SUPPORT_PHONE + ". Our team is ready to provide the guidance and care you need.",
            "items": []
          }
        ]
      }
    ]
  },
  "test": {
    "slug": "test",
    "group": "MISSING",
    "eyebrow": "Limited seats available — 100% confidential",
    "title": "You don't have to carry everything alone.",
    "intro": "Overwhelmed by work, family, and life? Koottukaari gives you a safe daily space to share, reflect, and grow — led by Dr. Aswathi Usha Raman, Consultant Psychologist.",
    "lines": [
      "A 30-day guided emotional support program for Malayalee women.",
      "Limited seats per batch — only 12 women per cohort.",
      "100% confidential. Women-only. Secure payment."
    ],
    "actions": [
      {
        "label": "Start Your 30-Days Support",
        "href": "#journey",
        "tone": "dark"
      },
      {
        "label": "Talk to Us First",
        "href": whatsappUrl(),
        "tone": "light",
        "external": true
      }
    ],
    "seo": {
      "title": "Koottukaari | Koott",
      "description": "",
      "noindex": true,
      "image": "https://static.wixstatic.com/media/624142_ea15ab4e7437403e9f749c71a2bc90a7%7Emv2.png"
    },
    "sections": [
      {
        "heading": "If this sounds like you... 🫂",
        "blocks": [
          {
            "kind": "p",
            "text": "You wake up already tired. Somewhere between office emails, caring for family, and keeping a \"normal\" face in front of everyone — your own feelings have gone quiet."
          },
          {
            "kind": "darkList",
            "items": [
              {
                "body": "You hold space for everyone else’s problems, but have no safe space to put your own."
              },
              {
                "body": "You feel guilty for feeling low — because “others have it worse.”"
              },
              {
                "body": "You cry in the bathroom or on the way to work, then wipe your eyes and carry on."
              },
              {
                "body": "You want to set boundaries, but “what will they think?” stops you."
              },
              {
                "body": "You’ve thought about therapy, but it feels scary, expensive, or too intense right now."
              }
            ]
          }
        ]
      },
      {
        "heading": "",
        "label": "What Koottukaari gives",
        "blocks": [
          {
            "kind": "p",
            "text": "Koottukaari was created for women exactly like you — women who are not \"broken\" but are tired of carrying everything alone."
          },
          {
            "kind": "numbered",
            "items": [
              {
                "title": "Women-only community",
                "body": "A private, safe space only for women."
              },
              {
                "title": "Daily WhatsApp check-ins",
                "body": "Guided support every single day."
              },
              {
                "title": "Expert-led therapy",
                "body": "Real sessions with Dr. Aswathi."
              }
            ]
          },
          {
            "kind": "link",
            "label": "See how the 1-month journey works",
            "href": "#journey",
            "tone": "dark"
          }
        ]
      },
      {
        "heading": "What is Koottukaari?",
        "blocks": [
          {
            "kind": "p",
            "text": "Koottukaari is a carefully designed women’s wellness program, rooted in Scopus-approved research and genuine care. With gentle, consistent monitoring of your physical health to support your emotional wellbeing, Koottukaari offers a safe space and a team that truly wants to help you heal, grow, and feel lighter. Come, walk with us — let’s make life more peaceful, balanced, and beautifully yours."
          },
          {
            "kind": "link",
            "label": "See the reserach behind it on SCOPUS",
            "href": "https://www.emerald.com/mhsi/article/doi/10.1108/MHSI-11-2025-0292/1325160/KOOTTKARI-a-digital-initiative-for-women-s-mental",
            "tone": "dark",
            "external": true
          }
        ]
      },
      {
        "heading": "",
        "label": "What the program holds",
        "blocks": [
          {
            "kind": "numbered",
            "items": [
              {
                "title": "4 Therapy Sessions",
                "body": "4 live sessions with Dr. Aswathi — an intake, mid-program review, and final wrap-up session."
              },
              {
                "title": "Daily WhatsApp Check-ins",
                "body": "Morning mood check, evening reflection, and micro-tasks — about 10–15 minutes per day."
              },
              {
                "title": "Assessments & Insights",
                "body": "Big-5 personality profile and DASS assessment to understand your emotional baseline."
              },
              {
                "title": "Women-Only Safe Space",
                "body": "A confidential, moderated group for Malayalee women — with an optional community sharing space."
              }
            ]
          },
          {
            "kind": "link",
            "label": "See how the 1-month journey works",
            "href": "#journey",
            "tone": "dark"
          }
        ]
      },
      {
        "heading": "How Koottukaari works",
        "blocks": [
          {
            "kind": "p",
            "text": "Benifits of Koottukari"
          },
          {
            "kind": "p",
            "text": "A seamless blend of therapy and daily support"
          },
          {
            "kind": "numbered",
            "items": [
              {
                "title": "Intake Session",
                "body": "60 minutes. A personal 60-minute session with Dr. Aswathi. Share your story, complete your Big-5 & DASS assessments, and set your intentions for the 30 days."
              },
              {
                "title": "Daily Check-ins via WhatsApp",
                "body": "10–15 min/day. Morning mood check-in, evening reflection, and daily micro-tasks. Text, voice, or emoji — your comfort, your pace."
              },
              {
                "title": "Weekly Review Sessions",
                "body": "Mid-program session at Week 2 to review progress and adjust your plan. Plus a final 60-minute wrap-up at Week 4."
              },
              {
                "title": "Graduation & Next Steps",
                "body": "Celebrate your journey. Receive a personalised next-steps plan — whether that’s continued therapy, self-care, or simply living better."
              }
            ]
          },
          {
            "kind": "p",
            "text": "“You can catch up anytime. There's no penalty for missing a day — guided check-ins are always there for you.”"
          },
          {
            "kind": "link",
            "label": "Get Started — Apply Now →",
            "href": whatsappUrl(),
            "tone": "dark",
            "external": true
          }
        ]
      },
      {
        "heading": "How the 30-day journey works",
        "id": "journey",
        "blocks": [
          {
            "kind": "p",
            "text": "Four intentional weeks: Awareness, Expression, Regulation, Strength. Each building gently on the last."
          },
          {
            "kind": "darkList",
            "title": "Week 1. Awareness",
            "intro": "Identify emotions & stress patterns",
            "items": [
              {
                "body": "Day 1 — Emotional check-in + 1-line journal reflection."
              },
              {
                "body": "Day 2 — 3-minute body scan + reflection via emoji."
              },
              {
                "body": "Daily prompts to name your feelings without judgment."
              }
            ]
          },
          {
            "kind": "darkList",
            "title": "Week 2. Expression",
            "intro": "Safely express your feelings",
            "items": [
              {
                "body": "Day 8 — Letter-writing exercise."
              },
              {
                "body": "Day 9 — Share with Junior Psychologist."
              },
              {
                "body": "Exploring patterns in how you communicate — or hold back."
              }
            ]
          },
          {
            "kind": "darkList",
            "title": "Week 3. Regulation",
            "intro": "Learn coping techniques",
            "items": [
              {
                "body": "Day 15 — Breathing & meditation exercise."
              },
              {
                "body": "Day 17 — Cognitive reframe prompt."
              },
              {
                "body": "Practical tools to manage difficult emotions in real time."
              }
            ]
          },
          {
            "kind": "darkList",
            "title": "Week 4. Strength",
            "intro": "Build resilience & plan ahead",
            "items": [
              {
                "body": "Day 22 — Gratitude & values exercise."
              },
              {
                "body": "Day 28 — Personal self-care plan for post-program."
              },
              {
                "body": "A closing session to honour how far you’ve come."
              }
            ]
          },
          {
            "kind": "link",
            "label": "Ready to begin? Join the next batch →",
            "href": "#pricing",
            "tone": "dark"
          }
        ]
      },
      {
        "heading": "Is Koottukaari right for you?",
        "blocks": [
          {
            "kind": "darkList",
            "title": "This is for you if...",
            "items": [
              {
                "body": "You’re a Malayalee woman who feels emotionally overwhelmed, stuck, or quietly struggling."
              },
              {
                "body": "You want real support — not just content to scroll through."
              },
              {
                "body": "You’re open to therapy but want a gentler, more accessible starting point."
              },
              {
                "body": "You can commit 5–10 minutes a day on WhatsApp for 30 days."
              },
              {
                "body": "You value being understood by women who share your cultural context."
              }
            ]
          },
          {
            "kind": "darkList",
            "title": "This may not be the right fit if...",
            "items": [
              {
                "body": "You are in immediate crisis, have active suicidal thoughts, or need emergency psychiatric support."
              },
              {
                "body": "You need intensive individual therapy or medication management right now."
              },
              {
                "body": "You prefer only video-based or in-person formats."
              }
            ]
          },
          {
            "kind": "p",
            "text": "Please note: Koottukaari is a supportive, educational program — not a substitute for crisis services, psychiatric care, or medication. If you are in crisis, please contact local emergency services or a trusted helpline in your area."
          },
          {
            "kind": "link",
            "label": "Still unsure? Chat with our team first",
            "href": whatsappUrl(),
            "tone": "dark",
            "external": true
          }
        ]
      },
      {
        "heading": "Everything included in your 30 days",
        "blocks": [
          {
            "kind": "p",
            "text": "One program. Everything you need to feel supported, understood, and equipped to move for"
          },
          {
            "kind": "darkList",
            "items": [
              {
                "body": "4 live therapy sessions with Dr. Aswathi Usha Raman."
              },
              {
                "body": "Big-5 personality & DASS mental health assessments."
              },
              {
                "body": "Resource library — worksheets, guided exercises, mindfulness practices."
              },
              {
                "body": "Daily WhatsApp check-ins — text, voice, or emoji support."
              },
              {
                "body": "Personalised plan — tailored tasks and reflections for your needs."
              },
              {
                "body": "Midway & final progress reports to track your growth."
              }
            ]
          },
          {
            "kind": "link",
            "label": "See Pricing & Join →",
            "href": "#pricing",
            "tone": "dark"
          }
        ]
      },
      {
        "heading": "Meet the experts behind Koottukaari",
        "blocks": [
          {
            "kind": "p",
            "text": "Dr. Aswathi Usha Raman is a Consultant Psychologist with 10+ years of experience and founder of Koott — a mental health platform for Malayalees. She has personally supported 500+ women through therapy, workshops, and digital programs."
          },
          {
            "kind": "p",
            "text": "She is especially passionate about:"
          },
          {
            "kind": "darkList",
            "title": "Dr. Aswathi focuses on:",
            "items": [
              {
                "body": "Making mental health accessible, culturally rooted, and free of clinical intimidation."
              },
              {
                "body": "Addressing the gendered emotional load Malayalee women carry across borders."
              },
              {
                "body": "Creating spaces where women feel seen — not fixed, not judged."
              }
            ]
          },
          {
            "kind": "h3",
            "text": "Junior Psychologist Team"
          },
          {
            "kind": "p",
            "text": "Trained graduates provide daily WhatsApp support under Dr. Aswathi’s supervision — trained in compassionate communication and trauma-informed care."
          }
        ]
      },
      {
        "heading": "4.9 in Google reviews, Touched more than a million human lives.",
        "blocks": [
          {
            "kind": "quote",
            "text": "I have made all the deceision by myself to messup a lote of theings together, Thank you"
          },
          {
            "kind": "quote",
            "text": "I have made all the deceision by myself to messup a lote of theings together, Thank you"
          },
          {
            "kind": "quote",
            "text": "I have made all the deceision by myself to messup a lote of theings together, Thank you"
          },
          {
            "kind": "quote",
            "text": "I have made all the deceision by myself to messup a lote of theings together, Thank you"
          },
          {
            "kind": "quote",
            "text": "I have made all the deceision by myself to messup a lote of theings together, Thank you"
          }
        ]
      },
      {
        "heading": "Simple, transparent pricing",
        "id": "pricing",
        "blocks": [
          {
            "kind": "darkList",
            "title": "Complete 30-day program",
            "intro": "₹9,999 · One-time payment · No hidden fees",
            "items": [
              {
                "body": "4 live therapy sessions with Dr. Aswathi Usha Raman"
              },
              {
                "body": "Personality & mental health assessments"
              },
              {
                "body": "Daily WhatsApp check-ins & guided reflections"
              },
              {
                "body": "Women-only, moderated safe space"
              },
              {
                "body": "Workbook resources and audio practices"
              },
              {
                "body": "Personalised next-steps plan at the end"
              }
            ]
          },
          {
            "kind": "p",
            "text": "We keep each batch to just 12 women so the space feels intimate and safe"
          },
          {
            "kind": "link",
            "label": "Reserve my spot now",
            "href": whatsappUrl(),
            "tone": "dark",
            "external": true
          },
          {
            "kind": "link",
            "label": "Have questions? Chat with us first",
            "href": whatsappUrl(),
            "tone": "dark",
            "external": true
          }
        ]
      },
      {
        "heading": "FAQ's",
        "faq": [
          {
            "q": "How common is depression in Kerala?",
            "a": "Depression is a prevalent mental health condition in Keralites. As per the recent study, about 35 per cent of the population were affected by depression and the 20-35 age group, were mainly found suffering from depression."
          },
          {
            "q": "Can depression be treated?",
            "a": "Yes, depression is treatable. Treatment options may include psychotherapy, medication, lifestyle changes, and support from healthcare professionals."
          },
          {
            "q": "How do I know if I have depression?",
            "a": "If you consistently experience symptoms such as sadness, lack of interest, changes in sleep or appetite, and difficulty functioning, it's important to consult with a healthcare professional for an accurate diagnosis."
          },
          {
            "q": "Can depression affect physical health?",
            "a": "Yes, depression can impact physical health, leading to issues such as sleep disturbances, changes in appetite, fatigue, and a weakened immune system."
          },
          {
            "q": "Can lifestyle changes help manage depression?",
            "a": "Yes, adopting a healthy lifestyle can complement traditional treatments. Regular exercise, balanced nutrition, sufficient sleep, and social support can positively impact mood."
          },
          {
            "q": "Is medication always necessary for treating depression?",
            "a": "Not necessarily. The treatment approach varies. Some individuals may benefit from medication, while others may find relief through psychotherapy, lifestyle changes, or a combination of interventions."
          },
          {
            "q": "Can online therapy be effective for treating depression?",
            "a": "Yes, online therapy can be an effective option, providing accessibility and convenience for individuals seeking mental health support. However, the severity of depression may influence the choice of intervention."
          }
        ]
      },
      {
        "heading": "Your safety is our first commitment",
        "blocks": [
          {
            "kind": "p",
            "text": "Koottukaari is built on trust."
          },
          {
            "kind": "darkList",
            "items": [
              {
                "body": "Women-only community — moderated by Dr. Aswathi and her trained team."
              },
              {
                "body": "100% confidential. All participants sign a confidentiality agreement before joining."
              },
              {
                "body": "Your privacy is protected. We never share your information outside the program."
              },
              {
                "body": "WhatsApp end-to-end encryption + our own privacy standards applied at all times."
              },
              {
                "body": "Trauma-informed, gender-sensitive design — built around your safety and dignity."
              }
            ]
          }
        ]
      }
    ]
  },
  "malayali-psychologist-in-chennai": {
    "slug": "malayali-psychologist-in-chennai",
    "group": "LOCATION",
    "title": "Finding a Trusted Online Malayali Psychologist in Chennai",
    "intro": "Looking for an online malayali psychologist in Chennai? Koott helps you find the right therapist based on your needs and preferences. Reach out for personalized support on your mental health journey.",
    "seo": {
      "title": "Top Malayali Psychologists for Online Counseling in Chennai | Koott",
      "description": "Get afforable online therapy with expert Malayali psychologists in Chennai Personalized counseling in Malayalam. Start your mental health journey today with Koott.",
      "image": "https://static.wixstatic.com/media/624142_ea15ab4e7437403e9f749c71a2bc90a7%7Emv2.png"
    },
    "sections": [
      {
        "heading": "Consult with top malayali psychologists for online counselling in Chennai.",
        "paras": [
          "Meet Aswathi, a skilled and compassionate psychologist with over 7 years of experience supporting individuals through their mental health journeys. Holding an M.Phil in General Psychology and currently pursuing her Ph.D. at Christ University in Bengaluru, Aswathi combines extensive academic knowledge with practical expertise to guide her clients. Fluent in Malayalam, English, and Hindi, she connects easily with clients from diverse backgrounds.",
          "Aswathi specializes in helping individuals cope with stress, anxiety, workplace challenges, depression, phobias, relationship and family issues, as well as improving study skills. If you're seeking a trusted and experienced psychologist for online counseling, Aswathi is dedicated to supporting you every step of the way."
        ],
        "cards": []
      },
      {
        "heading": "We have got the Best Online Psychologist in Kerala.",
        "paras": [
          "To play, press and hold the enter key. To stop, release the enter key."
        ],
        "cards": []
      },
      {
        "heading": "We have got the Best Online Psychologist in Kerala.",
        "paras": [
          "To play, press and hold the enter key. To stop, release the enter key."
        ],
        "cards": []
      },
      {
        "heading": "Overall Mental Health & Therapy in Chennai",
        "paras": [
          "In Chennai, the demand for mental health support is growing as individuals recognize the importance of maintaining emotional well-being. Once a topic that was rarely discussed, mental health is now at the forefront of self-care in Chennai’s bustling urban environment. With the challenges of a fast-paced lifestyle such as job-related stress, family responsibilities, and the general pressures of city living seeking help from qualified professionals has become a proactive step for many.",
          "Malayalis in Chennai are increasingly opting for therapy to improve their mental resilience and emotional health. Counseling is no longer seen as a last resort but as an essential part of living a balanced life. Choosing an online Malayali psychologist in Chennai ensures culturally relevant care and personalized support in the language you’re most comfortable with.",
          "Each option is designed to address specific issues, making it easy to find the right type of support.",
          "Individual Counselling: Designed to help individuals manage personal stressors, adapt to life changes, and develop emotional resilience. Our licensed Malayali psychologists offer culturally sensitive support tailored to your personal journey.",
          "Couples and Relationship Counselling: This service focuses on helping couples build healthier relationships by enhancing communication, resolving conflicts, and fostering trust. Our sessions offer a safe space for meaningful conversations.",
          "Family Therapy: For families dealing with internal conflicts or communication challenges, family therapy provides a collaborative approach to strengthening bonds and promoting understanding.",
          "Counseling for Teens and Children: Young individuals face unique challenges such as academic stress, social pressures, and self-esteem issues. Our specialized therapy helps them develop coping strategies and build resilience.",
          "Online Counseling Services: Our online Malayali psychologists in Chennai offer flexibility for those balancing busy schedules or preferring the comfort of their own home. This option ensures access to expert care, regardless of location or mobility.",
          "Therapy is not just about addressing mental health challenges it’s also about personal growth, fostering healthier habits, and achieving greater clarity in life.",
          "At Koott, we strive to make high-quality counseling services affordable for everyone. Our online therapy sessions are priced between INR 800 and INR 2,500, offering a budget-friendly solution without compromising on the quality of care.",
          "We understand that mental health support should be accessible, and financial concerns should never be a barrier. Our services are designed to accommodate a range of budgets, ensuring that everyone can prioritize their well-being and receive the help they need.",
          "At Koott, we are committed to offering quality mental health care that is affordable and accessible, so you can focus on your emotional well-being without added financial stress. We are here to support you every step of the way, providing professional counseling that fits your needs and your budget.",
          "Whether you’re seeking help for stress management, personal challenges, or simply want a safe space to share your thoughts, Koott is here to support you."
        ],
        "cards": [
          {
            "title": "Types of Online Therapy & Counseling in Chennai",
            "body": "At Koott, we provide online counseling in Chennai tailored to the unique needs of Malayalis. Our services are designed to address diverse mental health concerns while being accessible and convenient:",
            "items": [
              "Anxiety and Depression Counseling",
              "Individual Therapy for Stress Management",
              "Couples and Relationship Counseling",
              "Family Therapy",
              "Counseling for Children and Teens"
            ]
          },
          {
            "title": "Benefits of Therapy in Chennai",
            "body": "Choosing therapy with a Malayali psychologist in Chennai offers numerous benefits:",
            "items": [
              "Improved emotional and mental well-being.",
              "Strengthened relationships through better communication.",
              "Enhanced coping mechanisms for life's challenges.",
              "Increased self-awareness and problem-solving skills.",
              "Better management of work-life balance and family stress."
            ]
          },
          {
            "title": "Cost of Counseling or Therapy in Chennai",
            "body": "The cost of therapy in Chennai can vary depending on several factors such as the therapist’s qualifications, session duration, and the type of therapy being offered. On average, online counseling sessions in Chennai typically range from INR 1,500 to INR 5,000. Some therapists may charge even more for specialized services or extended sessions.",
            "items": []
          },
          {
            "title": "How Koott Makes Therapy Accessible in Chennai",
            "body": "Koott’s team of expert Malayali psychologists in Chennai is committed to providing culturally attuned mental health care. Our psychologists hold advanced qualifications such as MPhil and clinical certifications, ensuring the highest level of professionalism and empathy.",
            "items": []
          }
        ]
      },
      {
        "heading": "Options of Counseling in Chennai",
        "paras": [
          "In Bangalore, clients can choose between online and offline counseling options to suit their preferences and schedules. Each option has unique benefits, offering flexible support tailored to individual needs.",
          "Online therapy with a Malayali psychologist in Chennai offers unmatched convenience. It allows you to connect with a professional from your preferred location, making it easier to schedule sessions while maintaining privacy. This option is ideal for those with busy lifestyles or limited mobility.",
          "For those who prefer face-to-face interactions, offline counseling services are also available in Chennai. These sessions provide a comforting, personal connection that some clients find invaluable.",
          "At Koott, we provide both online and offline counselling options to cater to your preferences.",
          "These institutions provide a range of services, from therapy and psychiatric evaluations to emergency interventions, ensuring holistic care.",
          "If you’re in need of support, our dedicated team of Malayali psychologists in Chennai is here to help you navigate difficult times. Your well-being is our priority, and we’re committed to providing guidance through compassionate and personalized counselling services.",
          "Please note that Koott does not provide immediate crisis support. For urgent assistance, we encourage you to reach out to local mental health helplines.",
          "For immediate help in Chennai, you can contact:",
          "Both helplines are available 24/7 and offer professional assistance to individuals in crisis.",
          "If you wish to start your journey toward better mental health with our experienced psychologists, reach out to us at " + SUPPORT_PHONE + ". We're here to support you in achieving emotional well-being.",
          "Opting for therapy in Chennai is a bold and transformative step toward better mental health. At Koott, we’re committed to connecting Malayalis in Chennai with compassionate psychologists who understand your language and culture.",
          "When you choose Koott, you’re not just choosing counselling you’re choosing a journey of healing and growth.",
          "Take the first step today. Book a session with a trusted Malayali psychologist in Chennai and begin your journey toward emotional well-being."
        ],
        "cards": [
          {
            "title": "Psychiatric Support in Chennai: Hospitals",
            "body": "Chennai is home to some of the best psychiatric facilities in India, offering comprehensive mental health services. Top options include:",
            "items": [
              "Institute of Mental Health, Chennai",
              "Apollo Hospitals, Chennai",
              "Vijaya Health Centre",
              "Tamil Nadu Mental Health Helpline: 104",
              "Snehi Suicide Prevention Helpline: 044-24640050"
            ]
          }
        ]
      }
    ]
  },
  "malayali-psychologist-in-us": {
    "slug": "malayali-psychologist-in-us",
    "group": "LOCATION",
    "title": "India's Trusted #1 Online Malayali Psychologist in United States",
    "intro": "Need expert online psychologists in the UK? Koott offers caring mental health support tailored to you. Start your journey to better well-being today!",
    "seo": {
      "title": "Malayali Psychologists for Online Counselling in US | Koott",
      "description": "Connect with a India's best malayali psychologist for online counselling in US. Get personilized metal health support from Koott's experienced psychologist!",
      "image": "https://static.wixstatic.com/media/624142_ea15ab4e7437403e9f749c71a2bc90a7%7Emv2.png"
    },
    "sections": [
      {
        "heading": "Kerala's No.1 Malayali Psychologists for online counseling in United Kingdom",
        "paras": [
          "Meet Aswathi, a compassionate psychologist with over seven years of experience helping people improve their mental well-being. She is currently pursuing her Ph.D. at Christ University, Bengaluru, and has completed an M.Phil in General Psychology, combining her expertise with a warm and understanding approach.",
          "Aswathi speaks Malayalam, English, and Hindi, making it easier for clients from different backgrounds to feel at ease. She specializes in addressing stress, anxiety, workplace struggles, depression, phobias, relationship issues, family conflicts, and study-related challenges.",
          "Aswathy Sampath is an experienced clinical psychologist based in Kochi with over five years of expertise in therapy. She holds an M.Phil. in Clinical Psychology from Manipal University and is fluent in Malayalam, English, Kannada, and Tamil, enabling her to connect with clients from varied backgrounds.",
          "Aswathy views therapy as a journey of understanding and overcoming life’s challenges with care and empathy. She collaborates closely with her clients to explore their thoughts and behaviors, helping them discover their inner strengths. Her supportive and personalized approach fosters a safe environment for healing and growth."
        ],
        "cards": [
          {
            "title": "We have got the best Malayali Psychologist from Kerala.",
            "body": "To play, press and hold the enter key. To stop, release the enter key.",
            "items": []
          }
        ]
      },
      {
        "heading": "",
        "paras": [],
        "cards": [
          {
            "title": "We have got the best Malayali Psychologist from Kerala.",
            "body": "To play, press and hold the enter key. To stop, release the enter key.",
            "items": []
          }
        ]
      },
      {
        "heading": "Overall Mental Health & Therapy for Malayalis in United States",
        "paras": [
          "In the United States, mental health awareness has grown significantly, emphasizing the importance of seeking support for emotional well-being. For Malayalis living in the US, adapting to a new culture, managing work and family responsibilities, and maintaining connections with loved ones in India can sometimes feel overwhelming. These unique challenges highlight the necessity of prioritizing mental health.",
          "Reaching out for therapy is no longer considered a sign of weakness but a proactive step toward self-improvement and happiness. Many Malayalis in the United States have embraced counselling to manage stress, enhance relationships, and navigate life transitions. With the convenience of online counselling, accessing experienced Malayali psychologists has never been easier.",
          "Our counseling services are customized to meet your unique needs, ensuring compassionate and effective care for a healthier and happier life.",
          "Online counselling is ideal for individuals with busy schedules, mobility challenges, or those living in remote areas of the US.",
          "At Koott, we are committed to bridging this gap by offering high-quality online counseling services at affordable rates, specifically designed for Malayalis living in the United States. Our session fees are structured to be both accessible and budget-friendly, starting at $30 and going up to $100, ensuring you can receive professional and personalized mental health care without undue financial strain.",
          "By providing culturally sensitive and affordable therapy, Koott makes it easier for Malayalis across the U.S. to connect with compassionate psychologists who understand their unique challenges. With Koott, you can prioritize your mental health while staying connected to your cultural roots, all from the comfort of your home. Quality mental health support is now within your reach.",
          "Whether you’re managing anxiety, relationship stress, or parenting challenges, our team of Malayali psychologists is here to support you."
        ],
        "cards": [
          {
            "title": "Types of Therapy Offered by Malayali Psychologists in United States",
            "body": "Malayali psychologists in the US offer tailored therapy services to address various mental health needs. At Koott, we provide:",
            "items": []
          },
          {
            "title": "Anxiety and Depression Counseling",
            "body": "Expert guidance to help manage persistent feelings of sadness, worry, or hopelessness.",
            "items": []
          },
          {
            "title": "Individual Therapy",
            "body": "Personalized sessions to manage stress, navigate life changes, and achieve personal growth.",
            "items": []
          },
          {
            "title": "Couples and Family Counseling",
            "body": "Strengthen your relationships and improve communication with therapy sessions designed for partners and families.",
            "items": []
          },
          {
            "title": "Counselling for Children and Teens",
            "body": "Support for younger individuals facing academic pressure, social challenges, or self-esteem issues.",
            "items": []
          },
          {
            "title": "Benefits of Online Counselling in United States",
            "body": "Accessing therapy from a Malayali psychologist in the US provides unique advantages:",
            "items": [
              "Cultural Understanding: Malayali psychologists understand the cultural nuances, family expectations, and identity challenges faced by Malayalis in the US.",
              "Language Comfort: Sessions are conducted in Malayalam or English, ensuring clear communication and emotional connection.",
              "Convenience: Receive therapy from the comfort of your home, eliminating the need for travel.",
              "Accessibility: Connect with experienced Malayali psychologists regardless of your location in the United States.",
              "Affordability: Online sessions are often more cost-effective than traditional in-person therapy.",
              "Privacy: Speak openly in a safe, confidential space from your own home.",
              "Flexibility: Schedule sessions that suit your lifestyle, making mental health care accessible for everyone."
            ]
          },
          {
            "title": "Cost of Online Counselling in United States",
            "body": "In the United States, counseling services generally range from $100 to $250 per session, depending on factors such as the therapist's qualifications, the type of therapy offered, and the session length. For many, these costs can make accessing consistent mental health support a challenge.",
            "items": []
          },
          {
            "title": "How Koott Supports Mental Health for Malayalis in United States",
            "body": "At Koott, we are dedicated to providing accessible and effective mental health care for Malayalis across the United States.",
            "items": []
          },
          {
            "title": "Why Choose Koott?",
            "body": "",
            "items": [
              "Experienced psychologists with clinical certifications.",
              "Counselling in Malayalam or English for a personalized experience.",
              "Affordable rates to ensure mental health care is within reach.",
              "Flexible scheduling to accommodate your needs."
            ]
          }
        ]
      },
      {
        "heading": "Options for Counselling in United States",
        "paras": [
          "When seeking mental health care, you can choose between online and in-person counseling.",
          "Both options offer effective support, allowing you to choose what suits your needs best.",
          "These facilities provide advanced care, including therapy, medication management, and specialized treatments.",
          "For ongoing therapy and support, Koott’s online counseling services offer flexible, confidential, and culturally sensitive sessions that are tailored to meet your individual needs.",
          "Please note: While Koott is here to guide you on your mental health journey, we do not provide immediate crisis support or emergency assistance. If you are in an urgent situation, please contact the emergency services or a crisis helpline listed above.",
          "Reach out to us for personalized therapy sessions with experienced Malayali psychologists in the UK, and take the first step toward better mental well-being.",
          "Mental health is an ongoing journey, and taking the first step toward seeking help can transform your life. With the support of experienced Malayali psychologists in the US, you can build resilience, overcome challenges, and create a fulfilling life.",
          "At Koott, we are here to guide you every step of the way. Whether you need individual therapy, family counselling, or expert advice, our team is ready to support you.",
          "Contact us today to start your journey to better mental health with trusted Malayali psychologists in the United States."
        ],
        "cards": [
          {
            "title": "Online Counseling: Your Convenient Solution",
            "body": "",
            "items": [
              "Connect with Malayali psychologists from anywhere in the US.",
              "Save time and effort with virtual sessions.",
              "Schedule appointments that fit your busy routine."
            ]
          },
          {
            "title": "In-Person Counseling: A Personal Approach",
            "body": "For those who prefer face-to-face interaction, in-person sessions may be available in select locations.",
            "items": []
          },
          {
            "title": "Psychiatry Options in United States",
            "body": "For those who require psychiatric care, the US offers a wide range of mental health services, including:",
            "items": [
              "Mayo Clinic: Renowned for comprehensive mental health treatment.",
              "Johns Hopkins Hospital: A leader in psychiatry and research.",
              "Cleveland Clinic: Expert psychiatric and behavioral health services."
            ]
          },
          {
            "title": "If you or someone you know is in crisis and needs immediate assistance, please reach out to the following resources:",
            "body": "",
            "items": [
              "National Emergency Services: Dial 999 for emergencies requiring police, ambulance, or fire services.",
              "Samaritans: Call 116 123 for free and confidential support, available 24/7.",
              "NHS Mental Health Crisis Helpline: Contact 111 for urgent mental health support and advice."
            ]
          }
        ]
      }
    ]
  },
  "best-psychologist-in-thiruvananthapuram": {
    "slug": "best-psychologist-in-thiruvananthapuram",
    "group": "LOCATION",
    "title": "Finding a Trusted Online Psychologist in Trivandrum",
    "intro": "Searching for the best online psychologist in Thiruvananthapuram? Let Koott help you. Explore specialties, experience, and approach. Reach out for personalized support on your mental health journey.",
    "seo": {
      "title": "Best Online Psychologist in Trivandrum | Koott",
      "description": "Best online psychologists in Thiruvanandhapuram with Koott! Affordable Malayali therapy from certified professionals for your mental health and wellness counselling.",
      "image": "https://static.wixstatic.com/media/624142_ea15ab4e7437403e9f749c71a2bc90a7%7Emv2.png"
    },
    "sections": [
      {
        "heading": "We have got the top Psychologists for Online Counseling in Trivandrum.",
        "paras": [
          "Experience the best online counseling with top psychologists in Thiruvananthapuram, here to support you every step of the way.",
          "To play, press and hold the enter key. To stop, release the enter key."
        ],
        "cards": []
      },
      {
        "heading": "Overall Mental Health & Therapy in Trivandrum",
        "paras": [
          "Mental health is an essential area of focus in Thiruvananthapuram, where rising mental health challenges are impacting various demographics, including students, professionals, and the elderly. The city has seen increasing awareness but also faces challenges like high suicide rates and untreated mental health conditions. Common issues include stress, anxiety, depression, and burnout, especially among young adults and healthcare professionals. Addressing these concerns, the city has witnessed the growth of counseling and therapy services aimed at providing support for emotional well-being. Integrating life skills and mental health education into schools is also emphasized as a preventative approach to equip individuals with tools to manage stress from a young age.",
          "For those seeking help, Thiruvananthapuram offers a variety of mental health services, including therapy, counseling, and psychiatric support. As mental health awareness grows, resources for accessible support are becoming more available, helping to foster a healthier community.",
          "Connecting with a qualified psychologist in Thiruvananthapuram can be life-changing, helping individuals manage stress, develop self-awareness, and build coping skills. Therapy is a proactive approach to well-being that not only addresses challenges but also nurtures a positive mindset. Online counseling in Thiruvananthapuram is gaining popularity for its accessibility and flexibility, making it easier than ever to connect with mental health experts from home. Taking this step is a sign of self-awareness and strength, helping individuals feel supported in their personal and professional growth.",
          "In Thiruvananthapuram, people have access to a wide range of counseling services, designed to meet specific mental health needs and personal challenges. Choosing the right form of counseling is crucial, as each type caters to particular concerns. At Koott, we offer:",
          "Each of these options is tailored to support various life challenges, making it easy to find the right type of therapy for individual needs.",
          "Individual Counseling: Ideal for personal growth, managing stress, and adapting to life changes. This one-on-one approach with a psychologist helps individuals explore their unique experiences, develop resilience, and work toward their personal goals.",
          "Couples and Relationship Counseling: Designed to help couples communicate more effectively, resolve conflicts, and strengthen their relationships. Counseling sessions offer a safe space to understand each other better and foster healthier partnerships.",
          "Family Therapy: For families facing communication barriers or conflicts, family therapy brings everyone together to improve understanding and resolve issues collaboratively, promoting a supportive home environment.",
          "Counseling for Teens and Children: This specialized counseling supports younger individuals in managing challenges related to school, self-esteem, and emotional regulation. Therapy can provide children and teens with tools for confidence, emotional control, and healthy relationships.",
          "Online Counseling Services: For residents with tight schedules or those outside the city, our online counseling in Thiruvananthapuram provides the same expert care from the comfort of home, ensuring accessibility for everyone.",
          "These counseling options are specifically structured to help individuals and families in Thiruvananthapuram achieve better mental health, creating a foundation for balanced, fulfilling lives.",
          "Many benefits come with seeking therapy in Thiruvananthapuram:",
          "Therapy supports overall mental and physical health.",
          "Improved communication skills that enhance relationships with family, friends, and colleagues.",
          "Helps individuals develop resilience and problem-solving skills to navigate challenges more effectively.",
          "Therapy helps foster a positive outlook on life, enabling better decision-making and self-understanding.",
          "At Koott, our licensed psychologists in Thiruvananthapuram are committed to empowering individuals by helping them regain control over their mental health and emotional well-being.",
          "The cost of therapy in Thiruvananthapuram typically ranges from INR 1,299 to INR 8,000 per session, depending on factors such as the therapist’s expertise, type of therapy provided, and session duration. Generally, highly qualified or specialized therapists may charge on the higher end, especially if they focus on specific therapeutic techniques or have extensive experience in the field.",
          "This variation in pricing reflects the diversity of therapeutic services available in Thiruvananthapuram. Many experienced professionals and specialists offer counseling at higher rates, while newer practitioners often offer lower rates as they build their practice. The range of fees allows clients to choose the service that best aligns with their financial and therapeutic needs, providing flexible options across varying budgets.",
          "At Koott, we aim to make mental health care more affordable without compromising quality. Our counseling sessions range from INR 749 to INR 2,499, offering access to certified professionals for a range of needs. By prioritizing affordability, Koott helps ensure that quality mental health support remains accessible to a broader audience in Thiruvananthapuram, catering to both individual budget considerations and the need for effective care.",
          "Koott aims to make mental health care approachable, offering online counseling in Thiruvananthapuram for those who prefer flexibility and privacy. Whether you need support managing stress, working through relationship issues, or seeking guidance on life challenges, Koott’s team is here to help. We believe everyone should have access to quality mental health care, and we are committed to making that a reality in Thiruvananthapuram."
        ],
        "cards": [
          {
            "title": "Your Story is Safe Here. Malayalam Counselling in Thiruvananthapuram",
            "body": "Verified Malayali Psychologists in Thiruvanathapuram. Therapy that feels like home.",
            "items": []
          },
          {
            "title": "How Koott Simplifies Mental Health Support",
            "body": "At Koott, we know that finding reliable mental health support is vital. Our team consists of certified psychologists in Thiruvananthapuram with experience in various fields, including clinical psychology, family counseling, and child therapy. Our psychologists are not only qualified but also compassionate, offering personalized care to each client.",
            "items": []
          }
        ]
      },
      {
        "heading": "",
        "paras": [],
        "cards": [
          {
            "title": "Your Story is Safe Here. Malayalam Counselling in Thiruvananthapuram",
            "body": "Verified Malayali Psychologists in Thiruvanathapuram. Therapy that feels like home.",
            "items": []
          }
        ]
      },
      {
        "heading": "",
        "paras": [
          "Both online and offline counseling options in Thiruvananthapuram are equally effective in supporting mental health goals, with Koott providing comprehensive care tailored to each client’s needs through online counselling.",
          "If you’re looking for mental health support and guidance, our Thiruvananthapuram-based team of experienced psychologists is here to help. Our online counseling sessions are designed to support you in achieving mental well-being through thoughtful guidance and personalized therapy, all from the comfort of your own home. While we provide dedicated support through scheduled sessions, please note that we do not offer immediate crisis intervention. For urgent situations, reaching out to emergency helplines is essential.",
          "Choosing therapy in Thiruvananthapuram is a powerful step toward self-growth and resilience. Far from being a sign of weakness, it’s a testament to your courage in seeking a better path forward and addressing important inner challenges.",
          "At Koott, we’re dedicated to providing accessible, high-quality therapy services, connecting individuals with compassionate, experienced online psychologists in Thiruvananthapuram. Supporting mental health is at the heart of our mission, and we’re here to ensure that help is available when you need it most. Embrace the journey—your well-being is worth it."
        ],
        "cards": [
          {
            "title": "Options for Counseling in Thiruvananthapuram",
            "body": "When it comes to mental health support, Thiruvananthapuram residents can choose between online and offline counseling based on personal preferences.",
            "items": [
              "Online Counseling: This option provides unmatched convenience for individuals with busy schedules or those who prefer sessions from home. Online therapy reduces the stress of travel and offers flexibility in scheduling, making it a practical choice for Thiruvananthapuram residents. It’s also typically more affordable, as therapists can lower rates due to reduced overhead costs.",
              "Offline Counseling: For those who prefer direct interaction, face-to-face counseling provides a traditional approach to therapy. Meeting with a psychologist in person can be beneficial for those who value in-person communication. This option is available for clients seeking a physical connection with their therapist."
            ]
          },
          {
            "title": "Psychiatric Options in Thiruvananthapuram: Hospitals",
            "body": "Thiruvananthapuram is home to several top-rated psychiatric hospitals and clinics offering comprehensive mental health care. Facilities like [Local Prominent Psychiatric Hospitals] provide extensive support, from assessments and diagnoses to ongoing therapy and crisis support. These institutions are equipped with expert teams dedicated to helping individuals manage mental health conditions in a compassionate, professional environment.",
            "items": []
          },
          {
            "title": "Mental Health Support and Helplines in Thiruvananthapuram",
            "body": "For immediate assistance, please contact the Thiruvananthapuram Mental Health Crisis Helpline at 0471-2552056 or the Kerala State Mental Health Emergency Team. These helplines are available 24/7 and staffed with professionals who can provide urgent help and guidance in times of crisis. Remember, support is just a call away.",
            "items": []
          }
        ]
      }
    ]
  },
  "malayali-psychologist-in-toronto": {
    "slug": "malayali-psychologist-in-toronto",
    "group": "LOCATION",
    "title": "#1 Trusted Online Counseling with Experienced Malayali Psychologists in Toronto",
    "intro": "Looking for an online psychologist in Toronto? Koott provides expert and culturally sensitive counseling with experienced Malayali psychologists. Begin your mental health journey today!",
    "seo": {
      "title": "No1 Malayali Psychologists for Online Counselling Toronto! Koott",
      "description": "Connect with a India's best malayali psychologist for online counselling in Toronto. Get the affordable personilized metal health support from Koott's psychologist!",
      "image": "https://static.wixstatic.com/media/624142_ea15ab4e7437403e9f749c71a2bc90a7%7Emv2.png"
    },
    "sections": [
      {
        "heading": "Kerala's Top Malayali Psychologists Offering Online Counseling in Toronto",
        "paras": [
          "Meet Aswathi, a dedicated psychologist with over seven years of experience in helping individuals improve their mental well-being. She is currently pursuing her Ph.D. at Christ University in Bengaluru and holds an M.Phil in General Psychology, blending academic knowledge with a compassionate approach to counseling.",
          "Fluent in Malayalam, English, and Hindi, Aswathi makes sure her clients feel comfortable and understood, regardless of their background. She specializes in supporting individuals facing stress, anxiety, workplace challenges, depression, phobias, relationship issues, family conflicts, and academic pressures.",
          "Aswathy Sampath is a skilled clinical psychologist based in Kochi, holding an M.Phil. in Clinical Psychology from Manipal University, with over five years of practical therapy experience. Fluent in Malayalam, English, Kannada, and Tamil, she is able to connect with clients from diverse cultural backgrounds.",
          "Aswathy believes therapy is a journey of understanding and overcoming life's challenges with empathy. She works closely with clients to explore their thoughts and behaviors, helping them discover their inner strength. Her caring and personalized approach creates a safe space for healing and personal growth."
        ],
        "cards": [
          {
            "title": "We have got the best Malayali Psychologist from Kerala.",
            "body": "To play, press and hold the enter key. To stop, release the enter key.",
            "items": []
          }
        ]
      },
      {
        "heading": "",
        "paras": [],
        "cards": [
          {
            "title": "We have got the best Malayali Psychologist from Kerala.",
            "body": "To play, press and hold the enter key. To stop, release the enter key.",
            "items": []
          }
        ]
      },
      {
        "heading": "Overall Mental Health & Therapy Malayalis in Toronto",
        "paras": [
          "In Toronto, mental health awareness among Malayalis has grown considerably in recent years. A decade ago, there was less emphasis on seeking therapy or counseling, and mental health struggles were often dealt with privately due to societal stigma. However, the Malayali community in Toronto is now embracing the importance of mental well-being.",
          "The demands of life job stress, family responsibilities, or adjusting to a new environment have made it clear that taking care of mental health is essential. Today, many Malayalis in Toronto understand that a healthy mind is key to personal happiness and professional success. Seeking help from a Malayali psychologist in Toronto is no longer seen as a sign of weakness but as a proactive way to maintain balance and build resilience. Counseling is now widely recognized as an important step toward a happier, healthier life.",
          "Each type of therapy is tailored to help with specific challenges, ensuring personalized support for mental well-being.",
          "Working with a certified Malayali psychologist in Toronto helps individuals navigate their emotions and build a stronger, healthier outlook on life.",
          "At Koott, we’re changing that by offering affordable online counseling in Toronto tailored for Malayalis. Our sessions are priced between CAD $10 and $55, ensuring you receive professional, culturally sensitive care without straining your budget.",
          "With Koott’s experienced Malayali psychologists, quality mental health support in Toronto is accessible and affordable, helping you prioritize your well-being with ease.",
          "Whether you’re dealing with personal challenges, relationship issues, or family stress, our expert counselors are here to guide you. At Koott, we believe that mental health care should be available to everyone, and we’re committed to supporting the Malayali community in Toronto."
        ],
        "cards": [
          {
            "title": "Types of Online Therapy & Counseling Provided by Malayali Psychologists in Toronto",
            "body": "For Malayalis in Toronto, counseling options cater to diverse mental health needs. At Koott, we offer flexible online counseling in Toronto to ensure everyone gets the help they need conveniently. Here are some of the services provided:",
            "items": [
              "Anxiety and Depression Counseling",
              "Individual Therapy",
              "Couples and Family Counseling",
              "Counseling for Children and Teens",
              "Individual Counseling: This one-on-one therapy focuses on personal growth, managing stress, and coping with life’s changes. By working with a Malayali psychologist in Toronto, individuals can explore their feelings, build self-confidence, and develop effective strategies for handling challenges.",
              "Couples and Family Counselling: Whether it’s improving communication, resolving conflicts, or rebuilding trust, this type of counselling helps families and partners strengthen their relationships. A Malayali counsellor in Toronto can provide culturally sensitive support, making it easier to address issues that matter.",
              "Counseling for Teens and Children: Adolescents and children face unique pressures like school stress, peer challenges, and self-esteem issues. Specialized counselling ensures young minds are nurtured with care, helping them develop healthy coping mechanisms and confidence.",
              "Online Counselling in Toronto: For those balancing busy schedules or seeking therapy from the comfort of home, online counselling in Toronto is a convenient and effective option. It allows clients to connect with licensed Malayali psychologists who understand their culture and language, offering the same expert care through virtual sessions."
            ]
          },
          {
            "title": "Benefits of Getting Therapy in Toronto",
            "body": "Therapy offers many benefits to those seeking support:",
            "items": [
              "It improves mental and physical well-being.",
              "Therapy teaches better communication skills, improving personal and professional relationships.",
              "It helps develop resilience and effective problem-solving skills.",
              "Clients gain tools to handle stress, anxiety, and other challenges more effectively."
            ]
          },
          {
            "title": "Cost of Counselling or Therapy in Toronto",
            "body": "In Toronto, therapy sessions typically cost between CAD $80 and $200, depending on the therapist’s expertise, therapy type, and session duration. This can make accessing mental health support a financial challenge for many.",
            "items": []
          },
          {
            "title": "How Koott Makes It Easier for Malayalis in Toronto",
            "body": "At Koott, we aim to make mental health care simple and accessible for Malayalis in Toronto. Our team of trained Malayali psychologists in Toronto offers culturally relevant, compassionate, and effective care. With online counseling, you can talk to experienced psychologists who understand your concerns in your native language.",
            "items": []
          }
        ]
      },
      {
        "heading": "Options for Counseling in Toronto",
        "paras": [
          "When considering mental health care, choosing the right counseling format is important. In Toronto, both online and offline counseling options are available, but online counseling in Toronto often stands out due to its flexibility and convenience.",
          "At Koott, we focus on your convenience, offering Online counselling options to suit your lifestyle.",
          "These services ensure that Malayalis in Canada have access to high-quality mental health care.",
          "Note: Koott does not provide immediate crisis support. Please use the helplines above for emergencies.",
          "Mental health is an ongoing journey, not a one-time destination. With the help of experienced Malayali psychologists in Toronto, you can strengthen your resilience, overcome challenges, and lead a happier, more fulfilling life.",
          "At Koott, we’re here to guide you every step of the way. Whether you need individual counseling or specialized therapy, our professional Malayali psychologists in Toronto are ready to support you.",
          "Take the first step toward better mental health today with our trusted online counseling in Toronto. Contact us now!"
        ],
        "cards": [
          {
            "title": "Online Counseling: The Flexible Choice",
            "body": "Online therapy eliminates the need for travel and allows clients to schedule sessions at their convenience. From the comfort of home, you can connect with a Malayali psychologist in Toronto who understands your culture and language. This makes therapy not only accessible but also comfortable for those who may feel nervous about starting.",
            "items": []
          },
          {
            "title": "Offline Counseling: A Direct Approach",
            "body": "For those who prefer in-person interactions, offline counseling provides face-to-face sessions with a psychologist. While this option is available, many Malayalis in Toronto find online counseling more convenient due to busy schedules and the availability of culturally relevant psychologists",
            "items": []
          },
          {
            "title": "Psychiatry Options in Canada",
            "body": "For individuals needing more specialized care, Canada offers excellent psychiatric services through hospitals and clinics. Facilities like CAMH (Centre for Addiction and Mental Health) and local psychiatric care centers across major cities provide mental health assessments, therapy, and ongoing support.",
            "items": []
          },
          {
            "title": "Need Immediate Help?",
            "body": "If you or someone you know is in crisis, contact:",
            "items": [
              "Emergency Services: Dial 911 for urgent assistance.",
              "Talk Suicide Canada: Call 1-833-456-4566 (24/7).",
              "Kids Help Phone: Call 1-800-668-6868.",
              "Text Crisis Line: Text 45645 for support."
            ]
          },
          {
            "title": "Koott: Online Counseling in Toronto",
            "body": "For ongoing mental health support, Koott's Malayali psychologists in Toronto offer confidential, culturally sensitive therapy sessions tailored to your needs.",
            "items": []
          }
        ]
      }
    ]
  },
  "psychiatry": {
    "slug": "psychiatry",
    "group": "MISSING",
    "title": "You can be fine.",
    "intro": "It might not leave you, but you can handle it well with our help and leave it gradually!",
    "seo": {
      "title": "Best Online Malayali Psychiatry | Koott",
      "description": "Find caring support with a Malayali Psychologist. Get help for chronic illness with Psychiatry and start your journey to better mental health today!",
      "image": "https://static.wixstatic.com/media/624142_ea15ab4e7437403e9f749c71a2bc90a7%7Emv2.png"
    },
    "sections": [
      {
        "heading": "Why do you need to improve ?",
        "blocks": [
          {
            "kind": "p",
            "text": "Your inner self troubles you to be weird and expert care only can make balancing to normal life"
          }
        ]
      },
      {
        "heading": "How 'koott' helps in improving",
        "blocks": [
          {
            "kind": "p",
            "text": "Psychotherapy and behavioral therapy improves your mental health and balance out your troubles."
          }
        ]
      },
      {
        "heading": "Choose the right one for you.",
        "blocks": [
          {
            "kind": "darkList",
            "items": [
              {
                "body": "Schizophrenia"
              },
              {
                "body": "Obsessive-compulsive disorder"
              },
              {
                "body": "Bipolar disorder"
              },
              {
                "body": "Multiple personality disorder"
              }
            ]
          },
          {
            "kind": "link",
            "label": "Book",
            "href": "/",
            "tone": "dark"
          },
          {
            "kind": "darkList",
            "items": [
              {
                "body": "Post-traumatic stress disorder"
              },
              {
                "body": "Amnesia"
              },
              {
                "body": "Alzheimer's disorder"
              },
              {
                "body": "Bipolar disorder"
              }
            ]
          },
          {
            "kind": "link",
            "label": "Book",
            "href": "/",
            "tone": "dark"
          },
          {
            "kind": "darkList",
            "items": [
              {
                "body": "Body Dysmorphic Disorder"
              },
              {
                "body": "Dementia"
              },
              {
                "body": "Impulse Control Disorder"
              },
              {
                "body": "& More."
              }
            ]
          },
          {
            "kind": "link",
            "label": "Book",
            "href": "/",
            "tone": "dark"
          }
        ]
      },
      {
        "heading": "How does it work ?",
        "blocks": [
          {
            "kind": "darkList",
            "items": [
              {
                "title": "Register or Contact us.",
                "body": "Fill the form, You could also use a nick-name"
              },
              {
                "title": "We will contact you.",
                "body": "Let it be a WhatsApp, Phone call, or Email."
              },
              {
                "title": "Start Therapy.",
                "body": "At your comfortable schedule and space"
              }
            ]
          }
        ]
      },
      {
        "heading": "SOS",
        "blocks": [
          {
            "kind": "p",
            "text": "We are not a medical service or suicide prevention helpline. If you are feeling suicidal, we would suggest you immediately call up a suicide prevention helpline"
          },
          {
            "kind": "link",
            "label": "Help Line Numbers",
            "href": "/support-kit",
            "tone": "dark"
          }
        ]
      }
    ]
  }
};

/** Look up one ported page by its URL slug. */
export function findStaticPage(slug) {
  return KOOTT_STATIC_PAGES[String(slug || '').toLowerCase()] || null;
}

export const STATIC_PAGE_SLUGS = Object.keys(KOOTT_STATIC_PAGES);

export default KOOTT_STATIC_PAGES;

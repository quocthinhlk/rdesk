import type { CourseContent } from '../lesson-types.ts';

const content: CourseContent = {
  slug: 'machine-learning-foundations',
  modules: [
    // Module 1: Learning from data
    {
      lessons: [
        {
          title: 'Features and labels',
          minutes: 20,
          summary:
            'Every supervised learning problem is a table: columns you know (features) and one column you want to predict (the label). This lesson teaches you to see problems that way.',
          body: [
            {
              kind: 'p',
              text: 'Machine learning sounds mysterious, but most of the practical work starts with a plain table. Each row is one example: a house, an email, a patient, a photo. Some columns describe the example, and one column holds the answer you want the computer to learn to predict. Once you can draw that table for a problem, you have already done the hardest thinking.',
            },
            { kind: 'h', text: 'Features, labels and examples' },
            {
              kind: 'p',
              text: 'A **feature** is a measurable input, such as the floor area of a house or the number of links in an email. The **label** (also called the target) is the value you want to predict, such as the sale price or whether the email is spam. An **example** is one row with its features and, during training, its label. A **model** is a function that maps features to a predicted label, and **training** means choosing that function using examples whose labels you already know. This setup is called **supervised learning**, because the known labels supervise the learning.',
            },
            {
              kind: 'table',
              head: ['Floor area (m²)', 'Bedrooms', 'Distance to center (km)', 'Price (label)'],
              rows: [
                ['52', '1', '3.5', '210,000'],
                ['80', '2', '6.0', '265,000'],
                ['120', '3', '12.0', '310,000'],
                ['95', '3', '2.0', '390,000'],
              ],
            },
            {
              kind: 'p',
              text: 'In code, the features are usually stored in a 2-D array called `X` with shape `(n_examples, n_features)`, and the labels in a 1-D array called `y` with shape `(n_examples,)`. The table above gives an `X` of shape `(4, 3)` and a `y` of shape `(4,)`.',
            },
            { kind: 'h', text: 'Regression or classification?' },
            {
              kind: 'p',
              text: 'The type of the label decides the type of problem. If the label is a number on a continuous scale (a price, a temperature, minutes until delivery), it is a **regression** problem. If the label is one of a fixed set of categories (spam or not spam, cat or dog or bird), it is a **classification** problem. With two categories it is binary classification; with more it is multi-class.',
            },
            {
              kind: 'list',
              items: [
                "Predict tomorrow's electricity use in kWh: regression.",
                'Decide whether a card payment is fraudulent: binary classification.',
                'Tag a support ticket as billing, bug or feature request: multi-class classification.',
                'Predict a star rating from 1 to 5: either one. Treating it as classes ignores that 4 is closer to 5 than to 1, so regression is often a reasonable start.',
              ],
            },
            { kind: 'h', text: 'Turning raw data into features' },
            {
              kind: 'p',
              text: 'Models only understand numbers, so every column must become numeric. Numbers can usually stay as they are. Categories such as a city name need **one-hot encoding**: one new column per category, holding 1 for the matching category and 0 elsewhere. You should not simply number the cities 1, 2, 3, because the model would then believe city 3 is "bigger" than city 1. Dates are often split into useful parts such as day of week or month.',
            },
            {
              kind: 'code',
              lang: 'python',
              caption: 'Building X and y with numpy and one-hot encoding a category',
              code: `import numpy as np

# Raw rows: (floor area, bedrooms, city, price)
rows = [
    (52, 1, "Lyon", 210_000),
    (80, 2, "Paris", 265_000),
    (120, 3, "Lyon", 310_000),
    (95, 3, "Nice", 390_000),
]

cities = sorted({r[2] for r in rows})          # ['Lyon', 'Nice', 'Paris']

def to_features(area, bedrooms, city):
    one_hot = [1.0 if city == c else 0.0 for c in cities]
    return [float(area), float(bedrooms), *one_hot]

X = np.array([to_features(a, b, c) for a, b, c, _ in rows])
y = np.array([price for *_, price in rows], dtype=float)

print(X.shape, y.shape)   # (4, 5) (4,)
print(X[0])               # [52.  1.  1.  0.  0.]`,
            },
            {
              kind: 'p',
              text: 'scikit-learn ships small datasets that are already in this shape, which is handy for practice. The diabetes dataset, for example, has 442 examples, 10 numeric features and a numeric label that measures disease progression one year later.',
            },
            {
              kind: 'code',
              lang: 'python',
              code: `from sklearn.datasets import load_diabetes

data = load_diabetes()
X, y = data.data, data.target
print(X.shape, y.shape)        # (442, 10) (442,)
print(data.feature_names)      # ['age', 'sex', 'bmi', 'bp', 's1', ...]
print(y[:5])                   # the first five labels`,
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Only use features that will really be available at prediction time. A column such as "refund issued" is a perfect predictor of "order was a problem", but you do not know it yet when the order arrives. Using it is called **leakage**, and it produces models that look great in testing and fail in real use.',
            },
            {
              kind: 'p',
              text: "For a gentle visual walk through these ideas, the opening units of Google's [Machine Learning Crash Course](https://developers.google.com/machine-learning/crash-course) are a good companion to this lesson.",
            },
          ],
          takeaways: [
            'Supervised learning maps features (inputs) to a label (the answer) using examples with known labels.',
            'A numeric label means regression; a label from a fixed set of categories means classification.',
            'Features live in a 2-D array X of shape (examples, features); labels live in a 1-D array y.',
            'Categories need one-hot encoding rather than arbitrary numbers.',
            'Never use a feature that you would not have at the moment of prediction.',
          ],
          exercise: {
            title: 'Frame your first prediction problem',
            steps: [
              'Run the diabetes snippet above and print `data.DESCR` to read what each feature means.',
              'Write down in one sentence what the label is and whether this is regression or classification.',
              'Pick one more public dataset you find interesting (scikit-learn also bundles `load_wine` and `fetch_california_housing`) and write its feature list and label in a table like the one in this lesson.',
              'For each feature, mark whether it is numeric or categorical, and whether it would be known at prediction time.',
              'Save your notes: you will use one of these datasets for the module project.',
            ],
          },
          quiz: [
            {
              question: 'You want to predict how many minutes a food delivery will take. What kind of problem is this?',
              options: ['Binary classification', 'Regression', 'Multi-class classification', 'Unsupervised clustering'],
              answer: 1,
              explain: 'The label is a number on a continuous scale (minutes), so it is a regression problem.',
            },
            {
              question: 'Why should you one-hot encode a "city" column instead of mapping cities to 1, 2, 3?',
              options: [
                'Because one-hot encoding uses less memory',
                'Because models cannot read text at all, and one-hot is the only numeric format',
                'Because plain numbers imply an order and distance between cities that does not exist',
              ],
              answer: 2,
              explain:
                'Numbering categories makes the model treat them as ordered quantities. One-hot columns let each city have its own independent effect.',
            },
          ],
        },
        {
          title: 'Training and test sets',
          minutes: 20,
          summary:
            'A model that is graded on the data it studied tells you nothing. Learn how to hold data back so your evaluation predicts real-world performance.',
          body: [
            {
              kind: 'p',
              text: "Imagine a student who memorizes the answers to last year's exam. They would score perfectly on that exact exam and still fail a new one. Models can do the same thing. The goal of machine learning is not to fit the data you have; it is to make good predictions on data you have not seen yet. This ability is called **generalization**, and the only way to measure it is to test on examples the model never trained on.",
            },
            { kind: 'h', text: 'The train/test split' },
            {
              kind: 'p',
              text: 'Before you do anything else, shuffle your examples and set some aside as a **test set**, commonly 20% to 30% of the data. You train on the rest (the **training set**) and look at the test set only at the end. Shuffling matters because data files are often sorted, for example by date or by label, and an unshuffled split would give the model a skewed view.',
            },
            {
              kind: 'code',
              lang: 'python',
              code: `from sklearn.datasets import load_diabetes
from sklearn.model_selection import train_test_split

X, y = load_diabetes(return_X_y=True)

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42
)
print(X_train.shape, X_test.shape)   # (353, 10) (89, 10)`,
            },
            {
              kind: 'p',
              text: 'Setting `random_state` makes the shuffle repeatable, so you and anyone reading your work get the same split. For classification, pass `stratify=y` so that both sets keep the same share of each class. Without it, a rare class could end up almost absent from the test set by bad luck.',
            },
            { kind: 'h', text: 'Why you also need a validation set' },
            {
              kind: 'p',
              text: 'You will make many choices while building a model: which features to use, which algorithm, which settings (called **hyperparameters**). If you make those choices by checking the test score again and again, you slowly tune the model to the test set, and the test score stops being an honest estimate. The fix is a third set, the **validation set**, which you use for all those decisions. The test set is then opened once, at the very end.',
            },
            {
              kind: 'table',
              head: ['Set', 'Used for', 'How often you look'],
              rows: [
                ['Training', "Fitting the model's parameters", 'Every training run'],
                ['Validation', 'Choosing features, models and hyperparameters', 'As often as you like'],
                ['Test', 'One final, honest estimate', 'Once, at the end'],
              ],
            },
            { kind: 'h', text: 'Cross-validation for small datasets' },
            {
              kind: 'p',
              text: 'With only a few hundred examples, a single validation split is noisy: a lucky or unlucky split can move the score a lot. **k-fold cross-validation** reduces that noise. You split the training data into k equal folds (5 is a common choice). You train k times, each time holding out a different fold for validation, and average the k scores. Every training example is used for validation exactly once.',
            },
            {
              kind: 'code',
              lang: 'python',
              code: `from sklearn.datasets import load_diabetes
from sklearn.linear_model import LinearRegression
from sklearn.model_selection import cross_val_score, train_test_split

X, y = load_diabetes(return_X_y=True)
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42
)

# 5-fold cross-validation on the training set only
scores = cross_val_score(LinearRegression(), X_train, y_train, cv=5, scoring="r2")
print(scores.round(3))
print(f"mean R2 = {scores.mean():.3f} +/- {scores.std():.3f}")`,
            },
            {
              kind: 'p',
              text: 'Look at the spread of the five scores, not just the mean. If they vary widely, your data is small or uneven, and small differences between two models may be pure chance.',
            },
            { kind: 'h', text: 'Splits that respect the real world' },
            {
              kind: 'list',
              items: [
                "**Time series**: if you predict the future, train on the past and test on later dates. A random split lets the model peek at the future. scikit-learn's `TimeSeriesSplit` does this for cross-validation.",
                "**Grouped data**: if one customer has many rows, keep all of that customer's rows on the same side of the split (see `GroupShuffleSplit`). Otherwise the model can recognize the customer instead of learning the pattern.",
                '**Duplicates**: remove exact duplicate rows before splitting, or the same example may appear in both sets.',
              ],
            },
            {
              kind: 'note',
              tone: 'warning',
              text: "Fit preprocessing steps such as scaling on the training data only, then apply them to validation and test data. Computing a mean or standard deviation over the whole dataset leaks information from the test set. scikit-learn's `Pipeline` handles this for you, and you will use it in the next module.",
            },
          ],
          takeaways: [
            'Evaluate on examples the model never saw during training, or the score is meaningless.',
            'Use a validation set (or cross-validation) for decisions and keep the test set for one final check.',
            'Use `stratify=y` for classification so class proportions stay the same in each split.',
            'Split by time or by group when the real world works that way.',
            'Fit any preprocessing on the training set only.',
          ],
          exercise: {
            title: 'Split a dataset the honest way',
            steps: [
              'Load the dataset you chose in the previous lesson into `X` and `y`.',
              'Create an 80/20 train/test split with a fixed `random_state` and print the shapes.',
              'Run 5-fold cross-validation of `LinearRegression` on the training set and print each fold score.',
              'Change `random_state` to three different values and note how much the test score moves.',
              'Write two sentences on whether your data needs a time-based or grouped split, and why.',
            ],
          },
          quiz: [
            {
              question: 'Why should you avoid choosing hyperparameters by checking the test score repeatedly?',
              options: [
                'The test set becomes part of your tuning, so its score is no longer an unbiased estimate',
                'It is slower than using cross-validation',
                'scikit-learn raises an error if you score the test set twice',
              ],
              answer: 0,
              explain:
                'Every decision made by looking at the test score fits the model a little more to that set, so the final number becomes optimistic.',
            },
            {
              question: "You predict next month's sales from past monthly data. Which split is most appropriate?",
              options: [
                'A random 80/20 split',
                'A stratified split by sales amount',
                'Train on earlier months and test on the most recent months',
                'Use the full dataset for both training and testing',
              ],
              answer: 2,
              explain:
                'A time-based split mirrors real use, where you always predict the future from the past. A random split would let the model learn from future months.',
            },
          ],
        },
        {
          title: 'Linear regression',
          minutes: 30,
          summary:
            'The simplest useful model: a weighted sum of features plus a constant. You will fit one by hand, then with scikit-learn, and measure its error.',
          body: [
            {
              kind: 'p',
              text: 'Linear regression predicts a number as a weighted sum of the features. With one feature it is the line you met in school, `y = w * x + b`. With many features it becomes `prediction = w1*x1 + w2*x2 + ... + b`. The **weights** `w` say how much each feature pushes the prediction up or down, and the **bias** `b` is the prediction when all features are zero. Training means finding the weights and bias that make predictions as close as possible to the true labels.',
            },
            { kind: 'h', text: 'Measuring "close": mean squared error' },
            {
              kind: 'p',
              text: 'For each example, the **residual** is the true value minus the prediction. Squaring the residuals makes them all positive and punishes big mistakes more than small ones. Their average is the **mean squared error** (MSE), and linear regression chooses the weights that make it as small as possible. This is called **least squares**. Taking the square root gives the RMSE, which is in the same unit as the label and is easier to explain.',
            },
            { kind: 'h', text: 'A worked example by hand' },
            {
              kind: 'p',
              text: 'Take three points: (1, 2), (2, 4) and (3, 5). For one feature, least squares has a closed form: the slope is `w = sum((x - mean_x) * (y - mean_y)) / sum((x - mean_x)^2)` and the bias is `b = mean_y - w * mean_x`.',
            },
            {
              kind: 'list',
              ordered: true,
              items: [
                'Means: mean_x = 2, mean_y = 11/3 ≈ 3.667.',
                'Deviations of x: -1, 0, 1. Deviations of y: -1.667, 0.333, 1.333.',
                'Numerator: (-1)(-1.667) + 0(0.333) + 1(1.333) = 3.0. Denominator: 1 + 0 + 1 = 2. So w = 1.5.',
                'Bias: b = 3.667 - 1.5 × 2 ≈ 0.667.',
                'Predictions: 2.167, 3.667, 5.167. Residuals: -0.167, 0.333, -0.167.',
                'MSE = (0.0278 + 0.1111 + 0.0278) / 3 ≈ 0.056.',
              ],
            },
            {
              kind: 'code',
              lang: 'python',
              caption: 'Check the hand calculation with numpy',
              code: `import numpy as np

x = np.array([1.0, 2.0, 3.0])
y = np.array([2.0, 4.0, 5.0])

w = np.sum((x - x.mean()) * (y - y.mean())) / np.sum((x - x.mean()) ** 2)
b = y.mean() - w * x.mean()
pred = w * x + b
mse = np.mean((y - pred) ** 2)

print(f"w={w:.3f} b={b:.3f} mse={mse:.4f}")   # w=1.500 b=0.667 mse=0.0556`,
            },
            { kind: 'h', text: 'Many features with scikit-learn' },
            {
              kind: 'p',
              text: 'With several features the same idea holds, and scikit-learn solves it for you. Always compare against a **baseline**: a "model" that predicts the training mean for everyone. If your model cannot beat that, it has not learned anything useful.',
            },
            {
              kind: 'code',
              lang: 'python',
              code: `import numpy as np
from sklearn.datasets import load_diabetes
from sklearn.dummy import DummyRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_squared_error, r2_score
from sklearn.model_selection import train_test_split

data = load_diabetes()
X_train, X_test, y_train, y_test = train_test_split(
    data.data, data.target, test_size=0.2, random_state=42
)

baseline = DummyRegressor(strategy="mean").fit(X_train, y_train)
model = LinearRegression().fit(X_train, y_train)

for name, m in [("baseline", baseline), ("linear", model)]:
    pred = m.predict(X_test)
    rmse = np.sqrt(mean_squared_error(y_test, pred))
    print(f"{name:8s} RMSE={rmse:6.1f}  R2={r2_score(y_test, pred):.3f}")

# Which features push the prediction up or down?
for name, w in sorted(zip(data.feature_names, model.coef_), key=lambda p: -abs(p[1])):
    print(f"{name:4s} {w:8.1f}")`,
            },
            {
              kind: 'p',
              text: "**R²** (the coefficient of determination) compares your model's squared error with the baseline's. A value of 1 means perfect predictions, 0 means no better than predicting the mean, and a negative value means worse than the mean. The diabetes features are already scaled to similar ranges, so comparing the sizes of the weights is fair here. On raw data with different units, scale features first before reading weights as importance.",
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'A linear model can still fit curves if you give it curved features. Adding a column `x**2` lets it fit a parabola, because the model stays linear in its weights. You will see the danger of going too far with this in the overfitting lesson.',
            },
          ],
          takeaways: [
            'Linear regression predicts a weighted sum of features plus a bias.',
            'Least squares picks the weights that minimize the mean squared error.',
            "RMSE is in the label's own unit; R² compares your model to predicting the mean.",
            'Always report a simple baseline next to your model.',
            'Weights are only comparable as importance when features are on similar scales.',
          ],
          exercise: {
            title: 'Module project: predict a number from a public dataset',
            steps: [
              'Use the dataset you chose earlier (or `fetch_california_housing`) and make a fixed train/test split.',
              'Fit a `DummyRegressor` baseline and a `LinearRegression`, and report RMSE and R² for both on the test set.',
              'Print the three largest weights and write one sentence on what each means in plain language.',
              'Plot predicted against true values for the test set (with matplotlib if you have it) and describe where the model is most wrong.',
              'Write a short README: the question, the data source, the split, the two scores and one idea to improve the model.',
            ],
          },
          quiz: [
            {
              question: "A model's R² on the test set is -0.2. What does that tell you?",
              options: [
                'It explains 20% of the variance',
                'It does worse than always predicting the mean of the labels',
                'It has a small but positive correlation with the label',
              ],
              answer: 1,
              explain:
                "R² of 0 equals the mean baseline. A negative value means the model's squared error is larger than the baseline's.",
            },
            {
              question: 'Why does mean squared error square the residuals?',
              options: [
                'To make the unit of the error match the label',
                'To make the error smaller and easier to read',
                'To ignore outliers',
                'To make every error positive and penalize large errors more than small ones',
              ],
              answer: 3,
              explain:
                'Squaring removes the sign so errors do not cancel out, and a residual of 4 costs 16 while a residual of 2 costs only 4.',
            },
          ],
        },
      ],
    },
    // Module 2: Classification
    {
      lessons: [
        {
          title: 'Logistic regression',
          minutes: 25,
          summary:
            'Despite its name, logistic regression is a classifier. It turns a weighted sum into a probability with the sigmoid function, and learns by penalizing confident mistakes.',
          body: [
            {
              kind: 'p',
              text: 'Suppose you want to predict yes or no: is this tumor malignant, will this customer cancel? You could run linear regression on labels 0 and 1, but its output can be any number, like -3 or 7, which makes no sense as a probability. Logistic regression keeps the weighted sum from linear regression and squashes it into the range 0 to 1.',
            },
            { kind: 'h', text: 'From score to probability' },
            {
              kind: 'p',
              text: 'First compute a score `z = w1*x1 + ... + wn*xn + b`, exactly as before. Then pass it through the **sigmoid** function `sigmoid(z) = 1 / (1 + e^(-z))`. Large positive scores give probabilities near 1, large negative scores give probabilities near 0, and a score of exactly 0 gives 0.5.',
            },
            {
              kind: 'table',
              head: ['Score z', 'sigmoid(z)', 'Reading'],
              rows: [
                ['-4', '0.018', 'Very likely class 0'],
                ['-2', '0.119', 'Probably class 0'],
                ['0', '0.500', 'Undecided'],
                ['2', '0.881', 'Probably class 1'],
                ['4', '0.982', 'Very likely class 1'],
              ],
            },
            {
              kind: 'p',
              text: 'To get a hard yes or no, you compare the probability with a **threshold**, 0.5 by default. The set of points where the probability equals 0.5 is where `z = 0`, which is a straight line (or a flat plane in more dimensions). That is why logistic regression is called a **linear classifier**: it separates the classes with a straight boundary.',
            },
            { kind: 'h', text: 'Log loss: punishing confident mistakes' },
            {
              kind: 'p',
              text: 'Training uses **log loss** (also called binary cross-entropy). For an example whose true label is 1 and predicted probability is p, the loss is `-ln(p)`; for a true label of 0, it is `-ln(1 - p)`. Work through the numbers: if the true label is 1 and the model says p = 0.881, the loss is -ln(0.881) ≈ 0.13. If the model says p = 0.119, the loss is -ln(0.119) ≈ 2.13, sixteen times larger. As p approaches 0 for a true 1, the loss grows without limit. This pushes the model to be confident only when it is right.',
            },
            {
              kind: 'code',
              lang: 'python',
              caption: 'Sigmoid and log loss in numpy',
              code: `import numpy as np

def sigmoid(z):
    return 1.0 / (1.0 + np.exp(-z))

def log_loss(y_true, p):
    p = np.clip(p, 1e-12, 1 - 1e-12)   # avoid log(0)
    return -np.mean(y_true * np.log(p) + (1 - y_true) * np.log(1 - p))

print(sigmoid(np.array([-2.0, 0.0, 2.0])).round(3))   # [0.119 0.5   0.881]
print(round(log_loss(np.array([1]), np.array([0.881])), 3))  # 0.127
print(round(log_loss(np.array([1]), np.array([0.119])), 3))  # 2.129`,
            },
            { kind: 'h', text: 'Training a real classifier' },
            {
              kind: 'p',
              text: "scikit-learn's breast cancer dataset has 569 examples with 30 numeric measurements and a binary label. The features have very different ranges, so you scale them first. A `Pipeline` bundles the scaler and the model, which guarantees the scaler is fitted on training data only.",
            },
            {
              kind: 'code',
              lang: 'python',
              code: `from sklearn.datasets import load_breast_cancer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

X, y = load_breast_cancer(return_X_y=True)
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.25, stratify=y, random_state=0
)

clf = make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000))
clf.fit(X_train, y_train)

proba = clf.predict_proba(X_test[:3])[:, 1]   # probability of class 1
print(proba.round(3))
print(clf.predict(X_test[:3]))                # hard labels at threshold 0.5
print(f"test accuracy: {clf.score(X_test, y_test):.3f}")`,
            },
            {
              kind: 'p',
              text: 'For more than two classes, scikit-learn extends the same idea with the **softmax** function, which turns one score per class into probabilities that sum to 1. You will meet softmax again as the last layer of neural network classifiers.',
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'The 0.5 threshold is just a default. If missing a positive case is costly (a disease, a fraud), you can lower the threshold to catch more positives at the price of more false alarms. The next lesson gives you the metrics to make that trade-off on purpose.',
            },
          ],
          takeaways: [
            'Logistic regression computes a linear score and passes it through the sigmoid to get a probability.',
            'A score of 0 means probability 0.5; the decision boundary is a straight line or plane.',
            'Log loss heavily penalizes confident wrong answers.',
            'Scale features and use a Pipeline so preprocessing is fitted on training data only.',
            'The decision threshold is a choice you can tune, not a law.',
          ],
          exercise: {
            title: 'Train and inspect a logistic regression',
            steps: [
              'Run the breast cancer example and print the test accuracy.',
              'Use `clf.predict_proba` on the whole test set and count how many predictions fall between 0.4 and 0.6.',
              'Change the threshold to 0.3 by comparing probabilities yourself, and count how many more examples become class 1.',
              'Print the five largest coefficients from `clf[-1].coef_` together with `load_breast_cancer().feature_names`.',
              'Write down which class (0 or 1) means malignant in this dataset by reading `target_names`. You will need it in the next lesson.',
            ],
          },
          quiz: [
            {
              question: 'A logistic regression computes a score z = 0 for an example. What probability does it output?',
              options: ['0', '0.5', '1', 'It depends on the bias'],
              answer: 1,
              explain: 'sigmoid(0) = 1 / (1 + e^0) = 1 / 2 = 0.5. The bias is already included in the score z.',
            },
            {
              question: 'The true label is 1. Which prediction gives the largest log loss?',
              options: ['p = 0.9', 'p = 0.6', 'p = 0.5', 'p = 0.05'],
              answer: 3,
              explain:
                'The loss is -ln(p), which grows quickly as p moves toward 0. At p = 0.05 it is about 3.0, far above the others.',
            },
          ],
        },
        {
          title: 'Accuracy, precision, recall',
          minutes: 25,
          summary:
            'Accuracy can look excellent while a model misses everything that matters. Learn the confusion matrix and the metrics that reveal what kind of mistakes a classifier makes.',
          body: [
            {
              kind: 'p',
              text: 'Accuracy, the share of predictions that are correct, is easy to understand and easy to be fooled by. If 1 in 100 transactions is fraud, a model that always answers "not fraud" is 99% accurate and completely useless. To judge a classifier you need to see which kinds of errors it makes.',
            },
            { kind: 'h', text: 'The confusion matrix' },
            {
              kind: 'p',
              text: 'For a binary problem, call the class you care about **positive**. Every prediction falls into one of four cells: a **true positive** (TP) is a positive you caught, a **false negative** (FN) is a positive you missed, a **false positive** (FP) is a false alarm, and a **true negative** (TN) is a negative correctly left alone.',
            },
            {
              kind: 'p',
              text: 'Here is a worked example. A screening model sees 100 patients, 10 of whom are truly sick.',
            },
            {
              kind: 'table',
              head: ['', 'Predicted sick', 'Predicted healthy'],
              rows: [
                ['Actually sick (10)', 'TP = 8', 'FN = 2'],
                ['Actually healthy (90)', 'FP = 10', 'TN = 80'],
              ],
            },
            { kind: 'h', text: 'Four numbers from one table' },
            {
              kind: 'list',
              items: [
                '**Accuracy** = (TP + TN) / total = (8 + 80) / 100 = 0.88.',
                '**Precision** = TP / (TP + FP) = 8 / 18 ≈ 0.44. Of the patients flagged as sick, 44% really are.',
                '**Recall** (sensitivity) = TP / (TP + FN) = 8 / 10 = 0.80. The model catches 80% of the sick patients.',
                '**F1** = 2 × precision × recall / (precision + recall) = 2 × 0.444 × 0.8 / 1.244 ≈ 0.57. It is high only when both are high.',
              ],
            },
            {
              kind: 'p',
              text: "Now compare with the lazy model that calls everyone healthy: TP = 0, FN = 10, FP = 0, TN = 90. Its accuracy is 0.90, higher than our real model's 0.88, but its recall is 0. Accuracy alone would have picked the useless model.",
            },
            { kind: 'h', text: 'The precision–recall trade-off' },
            {
              kind: 'p',
              text: 'Moving the decision threshold trades one metric against the other. Lowering it flags more examples as positive, so recall rises and precision usually falls. Raising it does the opposite. Which matters more depends on costs: missing a cancer (low recall) is usually worse than an extra test (low precision), while a spam filter that hides real email (low precision) annoys users more than letting one spam message through.',
            },
            {
              kind: 'code',
              lang: 'python',
              code: `import numpy as np
from sklearn.datasets import load_breast_cancer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import confusion_matrix, precision_score, recall_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

X, y = load_breast_cancer(return_X_y=True)
y = 1 - y   # in this dataset 0 = malignant; make malignant the positive class

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.25, stratify=y, random_state=0
)
clf = make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000))
clf.fit(X_train, y_train)
proba = clf.predict_proba(X_test)[:, 1]

for threshold in (0.2, 0.5, 0.8):
    pred = (proba >= threshold).astype(int)
    tn, fp, fn, tp = confusion_matrix(y_test, pred).ravel()
    print(
        f"t={threshold}: TP={tp} FP={fp} FN={fn} TN={tn} "
        f"precision={precision_score(y_test, pred):.2f} "
        f"recall={recall_score(y_test, pred):.2f}"
    )`,
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Choose the threshold on a validation set (or with cross-validation), never on the test set. Tuning it on the test set is the same mistake as tuning any other hyperparameter there.',
            },
            {
              kind: 'p',
              text: 'If you want one number that does not depend on a threshold, look at the **ROC AUC** (`roc_auc_score`) or the **average precision** (`average_precision_score`). AUC is the probability that a randomly chosen positive gets a higher score than a randomly chosen negative; 0.5 is random guessing and 1.0 is a perfect ranking. With heavily imbalanced classes, average precision is usually more informative. For multi-class problems, `classification_report` prints precision, recall and F1 for each class.',
            },
          ],
          takeaways: [
            'Accuracy hides which mistakes a model makes, and it is misleading when classes are imbalanced.',
            'Precision asks "when it says positive, is it right?"; recall asks "of all positives, how many did it find?"',
            'Lowering the threshold usually raises recall and lowers precision.',
            'Pick the metric from the real cost of each kind of error.',
            'Always compare with the trivial majority-class baseline.',
          ],
          exercise: {
            title: 'Evaluate a classifier beyond accuracy',
            steps: [
              'Run the threshold example and copy the three rows into a small table.',
              'Add a `DummyClassifier(strategy="most_frequent")` and report its accuracy, precision and recall on the same test set.',
              'Print `classification_report(y_test, clf.predict(X_test))` and explain each column in one line.',
              'Decide which threshold you would ship for a screening tool and justify it in two sentences using the costs of FN and FP.',
            ],
          },
          quiz: [
            {
              question:
                'A fraud model flags 50 transactions; 40 of them are fraud. There were 80 frauds in total. What are precision and recall?',
              options: ['Precision 0.80, recall 0.50', 'Precision 0.50, recall 0.80', 'Precision 0.40, recall 0.50'],
              answer: 0,
              explain:
                'Precision = 40 / 50 = 0.80 (flags that were right). Recall = 40 / 80 = 0.50 (frauds that were found).',
            },
            {
              question: 'Only 2% of your examples are positive. Which statement is true?',
              options: [
                'An accuracy of 97% proves the model is good',
                'Precision and recall are not defined for imbalanced data',
                'Raising the threshold always increases recall',
                'A model that always predicts negative scores 98% accuracy, so accuracy alone is not enough',
              ],
              answer: 3,
              explain:
                'With 98% negatives, the trivial "always negative" model already gets 98% accuracy, so you need recall, precision or AUC to see real skill.',
            },
          ],
        },
        {
          title: 'Overfitting and regularization',
          minutes: 30,
          summary:
            'A model that is too flexible memorizes noise instead of learning patterns. You will see overfitting happen, diagnose it with validation scores, and control it with regularization.',
          body: [
            {
              kind: 'p',
              text: 'Every dataset contains signal (the real pattern) and noise (random variation that will not repeat). A model that is too simple misses the signal; this is **underfitting**. A model that is too flexible fits the noise as well; this is **overfitting**. Both lead to poor predictions on new data. Your job is to find the level of flexibility in between.',
            },
            { kind: 'h', text: 'Watching it happen' },
            {
              kind: 'p',
              text: 'The code below draws 20 noisy training points and 200 validation points from the same smooth curve, then fits polynomials of degree 1, 4 and 15. A polynomial of degree d is just linear regression on the features x, x², ..., x^d, so higher degree means more flexibility.',
            },
            {
              kind: 'code',
              lang: 'python',
              code: `import numpy as np
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_squared_error
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import PolynomialFeatures, StandardScaler

rng = np.random.default_rng(1)

def make_data(n):
    x = rng.uniform(0, 1, n).reshape(-1, 1)
    y = np.sin(2 * np.pi * x).ravel() + rng.normal(0, 0.2, n)
    return x, y

x_tr, y_tr = make_data(20)     # small training set
x_val, y_val = make_data(200)  # fresh data from the same source

for degree in (1, 4, 15):
    model = make_pipeline(
        PolynomialFeatures(degree), StandardScaler(), LinearRegression()
    ).fit(x_tr, y_tr)
    tr = mean_squared_error(y_tr, model.predict(x_tr))
    va = mean_squared_error(y_val, model.predict(x_val))
    print(f"degree {degree:2d}: train MSE {tr:.3f}  validation MSE {va:.3f}")`,
            },
            {
              kind: 'p',
              text: 'Run it and read the pattern. Degree 1, a straight line, is bad on both sets: it underfits. Degree 4 is good on both. Degree 15 has the lowest training error of all but a much worse validation error, because it bends through individual noisy points. The gap between training and validation error is the signature of overfitting.',
            },
            {
              kind: 'table',
              head: ['Symptom', 'Diagnosis', 'Things to try'],
              rows: [
                [
                  'High train error, high validation error',
                  'Underfitting (high bias)',
                  'More features, a more flexible model, less regularization',
                ],
                [
                  'Low train error, much higher validation error',
                  'Overfitting (high variance)',
                  'More data, fewer features, a simpler model, more regularization',
                ],
                ['Both low and close together', 'A good fit', 'Check once on the test set and stop'],
              ],
            },
            { kind: 'h', text: 'Regularization: a price on large weights' },
            {
              kind: 'p',
              text: 'Overfitted models tend to have huge weights that cancel each other out to hit every point. **Regularization** adds a penalty for large weights to the loss. **Ridge** (L2) regression minimizes `MSE + alpha * sum(w^2)`. **Lasso** (L1) uses `alpha * sum(|w|)`, which can push some weights to exactly zero and so also selects features. The hyperparameter `alpha` sets the strength: 0 means plain least squares, and a very large alpha drives all weights toward zero, which underfits.',
            },
            {
              kind: 'p',
              text: "A small worked example shows the effect. Suppose two weight vectors give the same training MSE of 0.04: A = (3, -2) and B = (30, -29). With alpha = 0.01 the ridge loss of A is 0.04 + 0.01 × (9 + 4) = 0.17, and B's is 0.04 + 0.01 × (900 + 841) = 17.45. Ridge strongly prefers A, the calmer solution.",
            },
            {
              kind: 'code',
              lang: 'python',
              caption: 'The same degree-15 model with different ridge strengths',
              code: `import numpy as np
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_squared_error
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import PolynomialFeatures, StandardScaler

rng = np.random.default_rng(1)

def make_data(n):
    x = rng.uniform(0, 1, n).reshape(-1, 1)
    y = np.sin(2 * np.pi * x).ravel() + rng.normal(0, 0.2, n)
    return x, y

x_tr, y_tr = make_data(20)
x_val, y_val = make_data(200)

for alpha in (1e-8, 1e-4, 1e-2, 1.0, 100.0):
    model = make_pipeline(PolynomialFeatures(15), StandardScaler(), Ridge(alpha=alpha))
    model.fit(x_tr, y_tr)
    va = mean_squared_error(y_val, model.predict(x_val))
    print(f"alpha={alpha:<8g} validation MSE={va:.3f}")`,
            },
            {
              kind: 'p',
              text: 'The validation error traces a U shape: a tiny alpha still overfits, a huge alpha flattens the curve and underfits, and a middle value makes even the degree-15 model behave well. In real projects you pick alpha with cross-validation (`RidgeCV` or `GridSearchCV` do this for you) rather than a single split. In classifiers the same idea appears under different names: `LogisticRegression` has a parameter `C`, which is the **inverse** of the regularization strength, so a smaller C means a stronger penalty. In neural networks you will meet weight decay (the same L2 penalty), dropout and early stopping, which all fight overfitting.',
            },
            {
              kind: 'note',
              tone: 'tip',
              text: "More data is the most reliable cure for overfitting. When you can't get more, a simpler model with regularization chosen by cross-validation is the next best thing.",
            },
          ],
          takeaways: [
            'Underfitting means the model is too simple; overfitting means it has memorized noise.',
            'A large gap between training and validation error signals overfitting.',
            'Ridge (L2) and Lasso (L1) add a penalty on weight size; alpha controls its strength.',
            "In scikit-learn's LogisticRegression, smaller C means stronger regularization.",
            'Choose regularization strength with validation data or cross-validation.',
          ],
          exercise: {
            title: 'Module project: a classifier with an honest evaluation',
            steps: [
              'Pick a classification dataset (breast cancer, `load_wine`, or one of your own) and create a stratified train/test split. Put the test set aside.',
              'Build a Pipeline of `StandardScaler` and `LogisticRegression`, and use `GridSearchCV` with `C` in [0.01, 0.1, 1, 10, 100] and 5-fold cross-validation on the training set.',
              'Report the best C, the mean cross-validation score and the training score, and say whether you see over- or underfitting.',
              'Evaluate the final model once on the test set: confusion matrix, precision, recall and F1, next to a majority-class baseline.',
              'Write a one-page report with the question, metric choice (and why), results table and two limitations of your evaluation.',
            ],
          },
          quiz: [
            {
              question: 'Training error is 0.01 and validation error is 0.45. What is the most likely problem?',
              options: ['Underfitting', 'Overfitting', 'A good fit', 'The labels are wrong'],
              answer: 1,
              explain:
                'Very low training error with much higher validation error means the model fits the training data, including its noise, but does not generalize.',
            },
            {
              question: "In scikit-learn's LogisticRegression, what happens when you lower C from 10 to 0.01?",
              options: [
                'Regularization gets stronger, so weights are pushed toward zero',
                'Regularization gets weaker, so the model becomes more flexible',
                'Nothing changes unless you also change the solver',
              ],
              answer: 0,
              explain:
                'C is the inverse of the regularization strength, so a smaller C means a bigger penalty on large weights.',
            },
          ],
        },
      ],
    },
    // Module 3: Neural networks
    {
      lessons: [
        {
          title: 'Neurons and layers',
          minutes: 25,
          summary:
            'A neural network is a stack of simple steps: weighted sums followed by a non-linear function. You will compute one neuron by hand, then a whole layer as a matrix multiplication.',
          body: [
            {
              kind: 'p',
              text: 'Linear and logistic regression draw straight boundaries. Many real patterns are curved: whether a pixel pattern is a "7", or whether two features matter only together. Neural networks get that extra power from a simple trick, repeated many times: compute a weighted sum, bend it with a non-linear function, and feed the result into the next weighted sum.',
            },
            { kind: 'h', text: 'One neuron' },
            {
              kind: 'p',
              text: 'A **neuron** takes inputs x, multiplies each by a weight, adds a bias, and applies an **activation function**: `output = activation(w1*x1 + w2*x2 + ... + b)`. Logistic regression is exactly one neuron with a sigmoid activation. The most common activation inside modern networks is **ReLU**, `relu(z) = max(0, z)`: it passes positive values through and turns negative ones into zero.',
            },
            {
              kind: 'p',
              text: 'Worked example: inputs x = (1, 2), weights w = (0.5, -0.25), bias b = 0.1. The weighted sum is 0.5 × 1 + (-0.25) × 2 + 0.1 = 0.5 - 0.5 + 0.1 = 0.1, and relu(0.1) = 0.1. Change the bias to -0.3 and the sum becomes -0.3, so the neuron outputs 0: it is "off" for this input.',
            },
            { kind: 'h', text: 'A layer is a matrix multiplication' },
            {
              kind: 'p',
              text: "A **layer** is many neurons that all read the same inputs. If you stack each neuron's weights as a column of a matrix W, the whole layer is `activation(x @ W + b)`. With a batch of examples in the rows of X, the same line processes all of them at once. This is why neural networks run so well on GPUs: they are mostly big matrix multiplications.",
            },
            {
              kind: 'code',
              lang: 'python',
              caption: 'Forward pass of a 4 → 8 → 3 network in numpy',
              code: `import numpy as np

rng = np.random.default_rng(0)

def relu(z):
    return np.maximum(0, z)

def softmax(z):
    z = z - z.max(axis=1, keepdims=True)   # for numerical stability
    e = np.exp(z)
    return e / e.sum(axis=1, keepdims=True)

# 4 input features -> 8 hidden neurons -> 3 output classes
W1, b1 = rng.normal(0, 0.5, (4, 8)), np.zeros(8)
W2, b2 = rng.normal(0, 0.5, (8, 3)), np.zeros(3)

X = rng.normal(size=(5, 4))       # a batch of 5 examples
H = relu(X @ W1 + b1)             # shape (5, 8)
P = softmax(H @ W2 + b2)          # shape (5, 3), each row sums to 1

print(H.shape, P.shape)
print(P.round(3))
print(P.sum(axis=1))              # [1. 1. 1. 1. 1.]
n_params = W1.size + b1.size + W2.size + b2.size
print("parameters:", n_params)    # 4*8 + 8 + 8*3 + 3 = 67`,
            },
            {
              kind: 'p',
              text: 'Count the parameters yourself: the first layer has 4 × 8 weights plus 8 biases (40), the second has 8 × 3 weights plus 3 biases (27), for 67 in total. Being able to count parameters and track array shapes through a network is a skill you will use constantly when debugging.',
            },
            { kind: 'h', text: 'Why the non-linearity is essential' },
            {
              kind: 'p',
              text: 'Without activation functions, stacking layers achieves nothing. Two linear layers compute `(x @ W1) @ W2`, which equals `x @ (W1 @ W2)`, a single linear layer with the matrix W1 @ W2. However many you stack, the result is still a straight-line model. The activation function between layers breaks this collapse and lets each layer build on the bent outputs of the previous one.',
            },
            {
              kind: 'code',
              lang: 'python',
              code: `import numpy as np

rng = np.random.default_rng(1)
x = rng.normal(size=(1, 3))
W1, W2 = rng.normal(size=(3, 4)), rng.normal(size=(4, 2))

two_layers = (x @ W1) @ W2
one_layer = x @ (W1 @ W2)
print(np.allclose(two_layers, one_layer))   # True: no extra power`,
            },
            {
              kind: 'table',
              head: ['Activation', 'Formula', 'Typical use'],
              rows: [
                ['ReLU', 'max(0, z)', 'Hidden layers; simple and fast'],
                ['tanh', '(e^z - e^-z) / (e^z + e^-z)', 'Hidden layers in small or older networks; output in (-1, 1)'],
                ['sigmoid', '1 / (1 + e^-z)', 'Output for binary classification'],
                ['softmax', 'e^zi / sum of e^zj', 'Output for multi-class classification'],
              ],
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'The [Neural networks](https://www.3blue1brown.com/topics/neural-networks) series by 3Blue1Brown animates exactly this picture of layers and weights, and is worth watching alongside this module.',
            },
          ],
          takeaways: [
            'A neuron computes a weighted sum plus a bias, then applies an activation function.',
            'A layer of neurons is one matrix multiplication: activation(X @ W + b).',
            'Without non-linear activations, any stack of layers collapses into a single linear model.',
            'ReLU is the default for hidden layers; sigmoid and softmax turn outputs into probabilities.',
            'Tracking shapes and parameter counts is a core debugging skill.',
          ],
          exercise: {
            title: 'Build a forward pass by hand',
            steps: [
              'Compute by hand the output of a ReLU neuron with x = (2, -1, 3), w = (0.2, 0.4, -0.1) and b = 0.05, then check it in numpy.',
              'Run the 4 → 8 → 3 network above and write down the shape after each line.',
              'Change it to 4 → 16 → 16 → 3 and predict the parameter count before printing it.',
              'Remove the ReLU and show with `np.allclose` that your three-layer network equals a single matrix.',
              'Keep this file: in the module project you will add training to it.',
            ],
          },
          quiz: [
            {
              question: 'A ReLU neuron has weights (1, -2), bias 0.5 and input (1, 1). What does it output?',
              options: ['-0.5', '0', '0.5', '1.5'],
              answer: 1,
              explain: 'The weighted sum is 1 × 1 + (-2) × 1 + 0.5 = -0.5, and relu(-0.5) = 0.',
            },
            {
              question: 'How many parameters does a single fully connected layer from 10 inputs to 5 outputs have?',
              options: ['15', '50', '55', '60'],
              answer: 2,
              explain: 'It has 10 × 5 = 50 weights plus one bias per output neuron (5), so 55 in total.',
            },
          ],
        },
        {
          title: 'Gradient descent',
          minutes: 30,
          summary:
            'Gradient descent is how almost every model in this course learns: measure the slope of the loss and take a small step downhill, again and again.',
          body: [
            {
              kind: 'p',
              text: 'Linear regression has a formula for the best weights, but a neural network with thousands of weights does not. Instead you start from random weights and improve them step by step. The tool for that is **gradient descent**, and it is the engine behind training nearly every modern model.',
            },
            { kind: 'h', text: 'Walking downhill' },
            {
              kind: 'p',
              text: 'Picture the loss as a landscape: each position is a choice of weights, and height is the loss. The **gradient** is a vector of slopes, one per weight, that points in the direction where the loss rises fastest. So you step the opposite way: `w = w - learning_rate * gradient`. The **learning rate** controls the step size.',
            },
            {
              kind: 'p',
              text: 'Worked example with one weight. Let the loss be `L(w) = (w - 3)^2`, which is smallest at w = 3. Its derivative is `2(w - 3)`. Start at w = 0 with learning rate 0.1:',
            },
            {
              kind: 'table',
              head: ['Step', 'w', 'Gradient 2(w - 3)', 'New w = w - 0.1 × gradient'],
              rows: [
                ['1', '0.000', '-6.000', '0.600'],
                ['2', '0.600', '-4.800', '1.080'],
                ['3', '1.080', '-3.840', '1.464'],
                ['4', '1.464', '-3.072', '1.771'],
              ],
            },
            {
              kind: 'p',
              text: 'Each step closes 20% of the remaining distance to 3, because `w - 3` is multiplied by (1 - 0.1 × 2) = 0.8. Steps shrink automatically as the slope flattens near the minimum.',
            },
            { kind: 'h', text: 'Choosing the learning rate' },
            {
              kind: 'p',
              text: 'With the same loss, the distance to the minimum is multiplied by (1 - 2 × learning rate) each step. At 0.01 the factor is 0.98: safe but slow. At 0.5 the factor is 0: you land on the minimum in one step (this only happens for such a simple loss). At 1.0 the factor is -1: you bounce between 0 and 6 forever. At 1.1 the factor is -1.2: every step overshoots further, and training **diverges**. In real training, a loss that shoots up or becomes `nan` usually means the learning rate is too high; a loss that barely moves often means it is too low.',
            },
            { kind: 'h', text: 'Fitting a line with gradient descent' },
            {
              kind: 'p',
              text: 'For linear regression with MSE loss, calculus gives the gradients: `dL/dw = (2/n) * sum((pred - y) * x)` and `dL/db = (2/n) * sum(pred - y)`. Here is the whole training loop in numpy. It recovers the line used to generate the data.',
            },
            {
              kind: 'code',
              lang: 'python',
              code: `import numpy as np

rng = np.random.default_rng(0)
x = rng.uniform(-1, 1, 100)
y = 3.0 * x + 2.0 + rng.normal(0, 0.1, 100)   # true line: w=3, b=2

w, b = 0.0, 0.0
lr = 0.1
for step in range(301):
    pred = w * x + b
    error = pred - y
    loss = np.mean(error ** 2)
    grad_w = 2 * np.mean(error * x)
    grad_b = 2 * np.mean(error)
    w -= lr * grad_w
    b -= lr * grad_b
    if step % 50 == 0:
        print(f"step {step:3d}  loss {loss:.4f}  w {w:.3f}  b {b:.3f}")`,
            },
            {
              kind: 'p',
              text: 'Run it and watch the loss fall quickly at first and then level off near the noise level, while w approaches 3 and b approaches 2.',
            },
            { kind: 'h', text: 'Mini-batches and stochastic gradient descent' },
            {
              kind: 'p',
              text: 'Computing the gradient over millions of examples for every step is slow. **Stochastic gradient descent** (SGD) estimates the gradient from a small random **mini-batch** (for example 32 or 64 examples) and updates after each one. The estimate is noisy, but you get many more updates for the same compute, and the noise can even help escape poor regions. One pass over all training data is called an **epoch**. Popular variants such as momentum and Adam adapt the step for each weight, but they all follow the same idea of stepping against the gradient.',
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Gradient descent is sensitive to feature scale. If one feature ranges up to 100,000 and another up to 1, a learning rate that is safe for one is far too big or too small for the other. Standardize your features before training.',
            },
          ],
          takeaways: [
            'Gradient descent repeats: compute the gradient of the loss, step a little in the opposite direction.',
            'The learning rate sets the step size; too high diverges, too low crawls.',
            'For MSE, gradients are averages of error times input, which you can write in a few lines of numpy.',
            'SGD uses small random mini-batches to get many cheap, noisy updates per epoch.',
            'Scale features so one learning rate suits every weight.',
          ],
          exercise: {
            title: 'Experiment with learning rates',
            steps: [
              'Run the line-fitting loop and confirm that w and b end near 3 and 2.',
              'Try learning rates 0.001, 0.1, 0.9 and 1.2; for each, record the loss after 300 steps or the step where it blows up.',
              'Change the loop to mini-batches of 10 shuffled examples per update and compare how fast the loss falls per epoch.',
              'Multiply x by 100 without changing the learning rate and explain what happens.',
              'Plot loss against step for two learning rates (with matplotlib if you have it) and save the chart for your project notes.',
            ],
          },
          quiz: [
            {
              question:
                'Loss L(w) = (w - 3)^2, current w = 5, learning rate 0.25. What is w after one gradient descent step?',
              options: ['4.0', '3.0', '4.5', '6.0'],
              answer: 0,
              explain: 'The gradient is 2(5 - 3) = 4. The new weight is 5 - 0.25 × 4 = 4.0.',
            },
            {
              question:
                'During training, the loss suddenly grows larger every step and becomes nan. What is the most likely cause?',
              options: [
                'The learning rate is too low',
                'The model is underfitting',
                'The learning rate is too high',
                'The mini-batch is too large',
              ],
              answer: 2,
              explain:
                'Steps that are too large overshoot the minimum by more each time, so the loss grows until the numbers overflow.',
            },
          ],
        },
        {
          title: 'Backpropagation by hand',
          minutes: 30,
          summary:
            'Backpropagation is the chain rule applied layer by layer, from the loss back to every weight. You will compute it by hand for a tiny network and then train a real one from scratch.',
          body: [
            {
              kind: 'p',
              text: 'Gradient descent needs the gradient of the loss with respect to every weight. In a deep network, a weight in the first layer affects the loss only through all the later layers. **Backpropagation** computes all those gradients efficiently by starting at the loss and moving backward, reusing each intermediate result. It is nothing more than the chain rule from calculus, applied carefully.',
            },
            { kind: 'h', text: 'The chain rule in one line' },
            {
              kind: 'p',
              text: 'If a change in w changes z, and a change in z changes L, then `dL/dw = dL/dz * dz/dw`. Intuitively: if z moves 3 units per unit of w, and L moves 2 units per unit of z, then L moves 6 units per unit of w. Backprop multiplies these local slopes along the path from each weight to the loss.',
            },
            { kind: 'h', text: 'A full worked example' },
            {
              kind: 'p',
              text: 'Take a network with one input, one hidden ReLU neuron and one output: `z1 = w1*x + b1`, `h = relu(z1)`, `y_hat = w2*h + b2`, and loss `L = (y_hat - y)^2`. Use x = 2, target y = 5, w1 = 0.5, b1 = 0, w2 = 3, b2 = 0.',
            },
            {
              kind: 'list',
              ordered: true,
              items: [
                'Forward: z1 = 0.5 × 2 + 0 = 1, h = relu(1) = 1, y_hat = 3 × 1 + 0 = 3, L = (3 - 5)² = 4.',
                'Start at the loss: dL/dy_hat = 2(y_hat - y) = 2(3 - 5) = -4.',
                'Output layer: dL/dw2 = dL/dy_hat × h = -4 × 1 = -4, and dL/db2 = -4 × 1 = -4.',
                'Into the hidden neuron: dL/dh = dL/dy_hat × w2 = -4 × 3 = -12.',
                'Through ReLU: its slope is 1 when z1 > 0, so dL/dz1 = -12 × 1 = -12.',
                'First layer: dL/dw1 = dL/dz1 × x = -12 × 2 = -24, and dL/db1 = -12.',
              ],
            },
            {
              kind: 'p',
              text: 'All gradients are negative, so gradient descent will increase every parameter, which pushes y_hat up toward 5. That matches intuition. You can also check one number numerically: nudge w1 to 0.501, and y_hat becomes 3 × 1.002 = 3.006, so L = (3.006 - 5)² ≈ 3.976. The loss fell by about 0.024 for a 0.001 nudge, a slope of -24, as computed.',
            },
            {
              kind: 'code',
              lang: 'python',
              caption: "Let PyTorch's autograd confirm the hand calculation",
              code: `import torch

x, y = torch.tensor(2.0), torch.tensor(5.0)
w1 = torch.tensor(0.5, requires_grad=True)
b1 = torch.tensor(0.0, requires_grad=True)
w2 = torch.tensor(3.0, requires_grad=True)
b2 = torch.tensor(0.0, requires_grad=True)

h = torch.relu(w1 * x + b1)
y_hat = w2 * h + b2
loss = (y_hat - y) ** 2
loss.backward()   # backpropagation

print(loss.item())                     # 4.0
print(w1.grad.item(), b1.grad.item())  # -24.0 -12.0
print(w2.grad.item(), b2.grad.item())  # -4.0 -4.0`,
            },
            { kind: 'h', text: 'A whole network from scratch' },
            {
              kind: 'p',
              text: 'With matrices the rules are the same, and the shapes tell you where to transpose. The network below learns XOR, the classic problem no straight line can solve: output 1 when exactly one input is 1. It has a tanh hidden layer of 8 neurons and a sigmoid output trained with log loss. A handy fact makes the last step simple: for sigmoid plus log loss, the gradient of the loss with respect to the output score is just `p - y`.',
            },
            {
              kind: 'code',
              lang: 'python',
              code: `import numpy as np

rng = np.random.default_rng(0)
X = np.array([[0, 0], [0, 1], [1, 0], [1, 1]], dtype=float)
y = np.array([[0], [1], [1], [0]], dtype=float)

W1, b1 = rng.normal(0, 1, (2, 8)), np.zeros(8)
W2, b2 = rng.normal(0, 1, (8, 1)), np.zeros(1)
lr = 0.5

def sigmoid(z):
    return 1 / (1 + np.exp(-z))

for step in range(5001):
    # forward
    h = np.tanh(X @ W1 + b1)                  # (4, 8)
    p = sigmoid(h @ W2 + b2)                  # (4, 1)
    loss = -np.mean(y * np.log(p) + (1 - y) * np.log(1 - p))

    # backward: chain rule from the loss to every parameter
    dz2 = (p - y) / len(X)                    # (4, 1)
    dW2 = h.T @ dz2                           # (8, 1)
    db2 = dz2.sum(axis=0)
    dz1 = (dz2 @ W2.T) * (1 - h ** 2)         # tanh'(z) = 1 - tanh(z)^2
    dW1 = X.T @ dz1                           # (2, 8)
    db1 = dz1.sum(axis=0)

    # gradient descent update
    W1 -= lr * dW1
    b1 -= lr * db1
    W2 -= lr * dW2
    b2 -= lr * db2

    if step % 1000 == 0:
        print(f"step {step:4d}  loss {loss:.4f}")

print(p.round(3).ravel())   # close to [0, 1, 1, 0]`,
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'When you write backprop yourself, always run a **gradient check**: change one weight by a tiny epsilon, recompute the loss, and compare (L(w + eps) - L(w - eps)) / (2 × eps) with your analytic gradient. If they disagree beyond a small tolerance, there is a bug in your backward pass.',
            },
            {
              kind: 'p',
              text: 'If you want to go deeper, Andrej Karpathy builds a tiny autograd engine from scratch in a video series that pairs well with this lesson, and the [Neural networks](https://www.3blue1brown.com/topics/neural-networks) series by 3Blue1Brown has two chapters that visualize backpropagation.',
            },
          ],
          takeaways: [
            'Backpropagation applies the chain rule from the loss backward to every parameter.',
            'Each layer multiplies the incoming gradient by its own local slope.',
            'For matrices, gradients have the same shape as the parameters; let shapes guide your transposes.',
            'Sigmoid with log loss gives the simple output gradient p - y.',
            'A numerical gradient check catches bugs in hand-written backward passes.',
          ],
          exercise: {
            title: 'Module project: a small network written from scratch',
            steps: [
              'Redo the worked example with target y = 2 instead of 5 and compute all six gradients by hand; check them with the PyTorch snippet.',
              'Run the XOR network, then add a numerical gradient check for three entries of W1 before training starts.',
              'Turn the code into a small class with `forward`, `backward` and `step` methods.',
              "Train it on scikit-learn's `make_moons(n_samples=500, noise=0.2)` with a train/test split, using mini-batches, and report test accuracy.",
              'Compare against `LogisticRegression` on the same split and explain in a few sentences why the network can do better.',
            ],
          },
          quiz: [
            {
              question: 'In a chain x → z → L, dz/dx = 4 and dL/dz = -0.5. What is dL/dx?',
              options: ['3.5', '-8', '-2', '4.5'],
              answer: 2,
              explain: 'By the chain rule, dL/dx = dL/dz × dz/dx = -0.5 × 4 = -2.',
            },
            {
              question:
                "A ReLU neuron's input z1 is negative for an example. What gradient flows back through it to its weights for that example?",
              options: [
                'The same gradient as from the layer above',
                "Zero, because ReLU's slope is 0 for negative inputs",
                'A negative gradient equal to z1',
              ],
              answer: 1,
              explain:
                'For z < 0, ReLU outputs a constant 0, so its slope is 0 and the gradient stops there for that example.',
            },
          ],
        },
      ],
    },
    // Module 4: Practice
    {
      lessons: [
        {
          title: 'Image models with a framework',
          minutes: 30,
          summary:
            'Move from hand-written numpy to PyTorch: tensors, automatic gradients, and a small convolutional network that classifies clothing images.',
          body: [
            {
              kind: 'p',
              text: 'You now understand what happens inside a network. Writing every gradient by hand does not scale, though, so real projects use a framework. **PyTorch** gives you tensors (numpy-like arrays that can live on a GPU), automatic backpropagation, ready-made layers and optimizers. In this lesson you will train an image classifier on Fashion-MNIST: 70,000 small grayscale images of clothing in 10 classes, 28 × 28 pixels each.',
            },
            { kind: 'h', text: 'Why convolutions for images' },
            {
              kind: 'p',
              text: 'You could flatten a 28 × 28 image into 784 numbers and use the dense layers from the last module. That ignores the fact that nearby pixels belong together, and a pattern such as an edge means the same thing anywhere in the image. A **convolutional layer** slides small filters (for example 3 × 3) across the image, so the same few weights detect a pattern at every position. Stacking convolutions lets early layers find edges and later layers combine them into shapes. **Max pooling** halves the width and height by keeping the largest value in each 2 × 2 block, which reduces computation and adds a little tolerance to small shifts.',
            },
            {
              kind: 'table',
              head: ['Layer', 'Output shape (channels × height × width)'],
              rows: [
                ['Input image', '1 × 28 × 28'],
                ['Conv 3×3, 16 filters, padding 1 + ReLU', '16 × 28 × 28'],
                ['Max pool 2×2', '16 × 14 × 14'],
                ['Conv 3×3, 32 filters, padding 1 + ReLU', '32 × 14 × 14'],
                ['Max pool 2×2', '32 × 7 × 7'],
                ['Flatten + Linear', '10 scores, one per class'],
              ],
            },
            { kind: 'h', text: 'Data and model' },
            {
              kind: 'code',
              lang: 'python',
              caption: 'Part 1: load the data and define the network (save as train.py)',
              code: `import torch
from torch import nn
from torch.utils.data import DataLoader
from torchvision import datasets, transforms

device = (
    "cuda" if torch.cuda.is_available()
    else "mps" if torch.backends.mps.is_available()
    else "cpu"
)

to_tensor = transforms.ToTensor()   # pixels -> float tensor in [0, 1]
train_data = datasets.FashionMNIST("data", train=True, download=True, transform=to_tensor)
test_data = datasets.FashionMNIST("data", train=False, download=True, transform=to_tensor)
train_loader = DataLoader(train_data, batch_size=64, shuffle=True)
test_loader = DataLoader(test_data, batch_size=256)

class SmallCNN(nn.Module):
    def __init__(self):
        super().__init__()
        self.features = nn.Sequential(
            nn.Conv2d(1, 16, kernel_size=3, padding=1), nn.ReLU(), nn.MaxPool2d(2),
            nn.Conv2d(16, 32, kernel_size=3, padding=1), nn.ReLU(), nn.MaxPool2d(2),
        )
        self.classifier = nn.Sequential(nn.Flatten(), nn.Linear(32 * 7 * 7, 10))

    def forward(self, x):
        return self.classifier(self.features(x))

model = SmallCNN().to(device)
print(model(torch.zeros(1, 1, 28, 28, device=device)).shape)   # torch.Size([1, 10])`,
            },
            { kind: 'h', text: 'The training loop' },
            {
              kind: 'p',
              text: 'Every PyTorch training loop has the same five lines at its heart: forward pass, compute loss, zero old gradients, `loss.backward()` to backpropagate, and `optimizer.step()` to update weights. `nn.CrossEntropyLoss` combines softmax and log loss, so the model outputs raw scores (called **logits**) and you never apply softmax yourself before the loss.',
            },
            {
              kind: 'code',
              lang: 'python',
              caption: 'Part 2: append to train.py',
              code: `loss_fn = nn.CrossEntropyLoss()
optimizer = torch.optim.Adam(model.parameters(), lr=1e-3)

def evaluate(loader):
    model.eval()
    correct = total = 0
    with torch.no_grad():
        for images, labels in loader:
            images, labels = images.to(device), labels.to(device)
            predictions = model(images).argmax(dim=1)
            correct += (predictions == labels).sum().item()
            total += labels.numel()
    return correct / total

for epoch in range(3):
    model.train()
    for images, labels in train_loader:
        images, labels = images.to(device), labels.to(device)
        logits = model(images)            # forward
        loss = loss_fn(logits, labels)    # how wrong?
        optimizer.zero_grad()             # clear old gradients
        loss.backward()                   # backpropagation
        optimizer.step()                  # gradient descent update
    print(f"epoch {epoch + 1}: last batch loss {loss.item():.3f}, "
          f"test accuracy {evaluate(test_loader):.3f}")

torch.save(model.state_dict(), "fashion_cnn.pt")`,
            },
            {
              kind: 'p',
              text: 'A few epochs on a laptop CPU take minutes, not hours. Compare the result against a plain logistic regression on the flattened pixels: the convolutional network should do clearly better, which shows the value of building the structure of images into the model.',
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Always call `model.eval()` before evaluating and `model.train()` before training. Some layers, such as dropout and batch normalization, behave differently in the two modes, and forgetting the switch is a common source of confusing results.',
            },
            {
              kind: 'p',
              text: 'The [Practical Deep Learning](https://course.fast.ai/) course from fast.ai takes a top-down approach to the same material, training strong image models in the first lesson and then opening up the details.',
            },
          ],
          takeaways: [
            "PyTorch provides tensors, automatic gradients, layers and optimizers so you don't write backprop by hand.",
            'Convolutions reuse small filters across the whole image; pooling shrinks the spatial size.',
            'The core loop is: forward, loss, zero_grad, backward, step.',
            'CrossEntropyLoss expects raw logits and integer class labels.',
            'Switch between model.train() and model.eval() explicitly.',
          ],
          exercise: {
            title: 'Train your first image model',
            steps: [
              'Run both parts of train.py and record the test accuracy after each epoch.',
              'Print the shape after every layer by passing one batch through `model.features` step by step, and check it against the table.',
              'Train a baseline: `nn.Sequential(nn.Flatten(), nn.Linear(784, 10))` with the same loop, and compare accuracies.',
              'Hold out 10% of the training set as a validation set with `torch.utils.data.random_split` and use it, not the test set, to decide the number of epochs.',
              'Show 10 wrongly classified test images with their true and predicted labels, and describe any pattern you see.',
            ],
          },
          quiz: [
            {
              question: 'A 16 × 28 × 28 tensor goes through a 2 × 2 max pooling layer. What is the output shape?',
              options: ['8 × 14 × 14', '16 × 14 × 14', '16 × 27 × 27', '16 × 56 × 56'],
              answer: 1,
              explain: 'Pooling halves the height and width but keeps the number of channels, giving 16 × 14 × 14.',
            },
            {
              question: 'What does `optimizer.zero_grad()` do in the training loop?',
              options: [
                "Resets the model's weights to zero",
                'Sets the learning rate to zero for evaluation',
                'Clears gradients from the previous step, because PyTorch adds new gradients to existing ones',
              ],
              answer: 2,
              explain:
                'PyTorch accumulates gradients by default. Without clearing them, each step would use the sum of all previous gradients.',
            },
          ],
        },
        {
          title: 'Transfer learning',
          minutes: 30,
          summary:
            'Instead of training from scratch, start from a network already trained on millions of images and teach only its last layer your classes. Good results with a few hundred photos become realistic.',
          body: [
            {
              kind: 'p',
              text: 'Training a large image model from scratch needs a lot of labeled data and compute. Luckily, the early layers of a network trained on a big, varied dataset such as ImageNet learn general features (edges, textures, shapes) that are useful for almost any photo task. **Transfer learning** reuses those layers and trains only what is specific to your problem. It is the standard way to build an image classifier with a small dataset.',
            },
            { kind: 'h', text: 'Two strategies' },
            {
              kind: 'list',
              items: [
                '**Feature extraction**: freeze every pretrained layer and replace the final layer with a new one sized for your classes. Only the new layer trains. It is fast and works well with little data.',
                '**Fine-tuning**: start with feature extraction, then unfreeze some of the later layers and keep training with a smaller learning rate. It often improves accuracy when your images differ from everyday photos, but it overfits more easily on tiny datasets.',
              ],
            },
            { kind: 'h', text: 'Organizing your data' },
            {
              kind: 'p',
              text: "torchvision's `ImageFolder` reads a folder per class, which makes it easy to use your own photos. Aim for a few dozen to a few hundred images per class, and keep validation images separate from the start.",
            },
            {
              kind: 'code',
              lang: 'text',
              code: `photos/
  train/
    cat/   img001.jpg ...
    dog/   img101.jpg ...
  val/
    cat/   ...
    dog/   ...`,
            },
            {
              kind: 'code',
              lang: 'python',
              caption: 'Feature extraction with a pretrained ResNet-18',
              code: `import torch
from torch import nn
from torch.utils.data import DataLoader
from torchvision import datasets, models, transforms

weights = models.ResNet18_Weights.DEFAULT
mean, std = [0.485, 0.456, 0.406], [0.229, 0.224, 0.225]   # ImageNet statistics

train_tf = transforms.Compose([
    transforms.RandomResizedCrop(224),       # augmentation: random crops
    transforms.RandomHorizontalFlip(),       # augmentation: mirror images
    transforms.ToTensor(),
    transforms.Normalize(mean, std),
])
val_tf = weights.transforms()                # resize, center crop, normalize

train_data = datasets.ImageFolder("photos/train", transform=train_tf)
val_data = datasets.ImageFolder("photos/val", transform=val_tf)
train_loader = DataLoader(train_data, batch_size=32, shuffle=True)
val_loader = DataLoader(val_data, batch_size=64)
classes = train_data.classes                 # e.g. ['cat', 'dog']

model = models.resnet18(weights=weights)
for param in model.parameters():
    param.requires_grad = False              # freeze the pretrained body
model.fc = nn.Linear(model.fc.in_features, len(classes))   # new head, trainable

optimizer = torch.optim.Adam(model.fc.parameters(), lr=1e-3)
loss_fn = nn.CrossEntropyLoss()

for epoch in range(5):
    model.train()
    for images, labels in train_loader:
        loss = loss_fn(model(images), labels)
        optimizer.zero_grad()
        loss.backward()
        optimizer.step()

    model.eval()
    correct = total = 0
    with torch.no_grad():
        for images, labels in val_loader:
            correct += (model(images).argmax(1) == labels).sum().item()
            total += labels.numel()
    print(f"epoch {epoch + 1}: validation accuracy {correct / total:.3f}")

torch.save({"state_dict": model.state_dict(), "classes": classes}, "classifier.pt")`,
            },
            {
              kind: 'p',
              text: "Three details matter here. First, the new images must be normalized with the same mean and standard deviation as the data the network was pretrained on, or the frozen layers see inputs they were never trained for. Second, **data augmentation** (random crops and flips) applies only to training data; it shows the model slightly different versions of each photo so it overfits less. Third, the class names are saved next to the weights, so the model's output index can be turned back into a label later.",
            },
            { kind: 'h', text: 'Fine-tuning a little further' },
            {
              kind: 'p',
              text: 'Once the new head has trained, you can unfreeze the last block of the network and continue with a lower learning rate, so the pretrained features adjust gently instead of being destroyed by large updates.',
            },
            {
              kind: 'code',
              lang: 'python',
              code: `for param in model.layer4.parameters():
    param.requires_grad = True

optimizer = torch.optim.Adam([
    {"params": model.layer4.parameters(), "lr": 1e-4},
    {"params": model.fc.parameters(), "lr": 1e-3},
])
# ...then run the same training loop for a few more epochs`,
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Look at the mistakes, not only the accuracy. Wrong predictions often reveal data problems, such as mislabeled photos, a class that is always photographed indoors, or near-duplicates across train and validation. Fixing the data usually helps more than tuning the model. [Practical Deep Learning](https://course.fast.ai/) from fast.ai shows this workflow in depth.',
            },
          ],
          takeaways: [
            'Pretrained networks already know general visual features; reuse them instead of starting from zero.',
            'Feature extraction trains only a new final layer; fine-tuning also updates some later layers with a small learning rate.',
            'Use the same normalization as the pretrained model, and augment only the training data.',
            'Save the class names together with the weights.',
            'Inspecting errors often points to data fixes that beat model tweaks.',
          ],
          exercise: {
            title: 'Build a classifier for your own photos',
            steps: [
              'Choose 2–4 classes you can photograph or download with clear licenses, and collect at least 40 images per class.',
              'Arrange them into `photos/train` and `photos/val` folders, with about 20% of each class in val.',
              'Run the feature extraction script and record validation accuracy per epoch.',
              'Unfreeze `layer4`, fine-tune for 3 more epochs, and compare.',
              'Build a confusion matrix on the validation set and look at every wrong image; write down what you would change in the data.',
            ],
          },
          quiz: [
            {
              question: 'Why do you freeze the pretrained layers at first?',
              options: [
                'To keep their general features intact while the new, randomly initialized head learns your classes',
                'Because pretrained layers cannot be trained in PyTorch',
                'To make the model larger',
                'So that data augmentation is applied',
              ],
              answer: 0,
              explain:
                'The new head starts random and produces large, noisy gradients early on. Freezing protects the useful pretrained features and makes training fast.',
            },
            {
              question: 'Which transform belongs in the validation pipeline?',
              options: [
                'RandomHorizontalFlip',
                'RandomResizedCrop',
                'A deterministic resize and center crop with ImageNet normalization',
              ],
              answer: 2,
              explain:
                'Validation should measure the model on consistent, unaltered images. Random augmentations belong to training only.',
            },
          ],
        },
        {
          title: 'Shipping a model behind an API',
          minutes: 30,
          summary:
            'A model is only useful when others can call it. You will load your saved classifier in a small web service, accept an image upload, and return predictions as JSON.',
          body: [
            {
              kind: 'p',
              text: 'So far your model lives inside a training script. To share it, you wrap it in an **inference service**: a program that loads the trained weights once at startup, accepts input over HTTP, and returns predictions. Any app, website or teammate can then use it without installing PyTorch. In this lesson you will build one with FastAPI, a popular Python web framework.',
            },
            { kind: 'h', text: 'Training code versus inference code' },
            {
              kind: 'list',
              items: [
                'Load weights once at startup, not on every request.',
                'Rebuild exactly the same architecture, then load the saved `state_dict` into it.',
                'Call `model.eval()` and run predictions inside `torch.inference_mode()` (or `torch.no_grad()`) so no gradients are tracked.',
                'Apply exactly the same preprocessing as validation, never the random training augmentations.',
                'Validate input: reject files that are not images, and limit their size.',
              ],
            },
            { kind: 'h', text: 'A prediction service' },
            {
              kind: 'p',
              text: 'Install the dependencies with `pip install fastapi uvicorn python-multipart pillow torch torchvision`, put the `classifier.pt` file from the previous lesson next to the script, and save the code below as `app.py`.',
            },
            {
              kind: 'code',
              lang: 'python',
              code: `import io

import torch
from fastapi import FastAPI, HTTPException, UploadFile
from PIL import Image, UnidentifiedImageError
from torchvision import models

MAX_BYTES = 5 * 1024 * 1024   # 5 MB upload limit

# Load once at startup
checkpoint = torch.load("classifier.pt", map_location="cpu")
classes = checkpoint["classes"]
model = models.resnet18(weights=None)
model.fc = torch.nn.Linear(model.fc.in_features, len(classes))
model.load_state_dict(checkpoint["state_dict"])
model.eval()
preprocess = models.ResNet18_Weights.DEFAULT.transforms()

app = FastAPI()

@app.get("/health")
def health():
    return {"status": "ok", "classes": classes}

@app.post("/predict")
def predict(file: UploadFile):
    data = file.file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(status_code=413, detail="Image is too large")
    try:
        image = Image.open(io.BytesIO(data)).convert("RGB")
    except UnidentifiedImageError:
        raise HTTPException(status_code=400, detail="Not a readable image")

    batch = preprocess(image).unsqueeze(0)          # shape (1, 3, 224, 224)
    with torch.inference_mode():
        probs = torch.softmax(model(batch), dim=1)[0]
    top = torch.topk(probs, k=min(3, len(classes)))
    return {
        "predictions": [
            {"label": classes[i], "probability": round(p, 4)}
            for p, i in zip(top.values.tolist(), top.indices.tolist())
        ]
    }`,
            },
            {
              kind: 'p',
              text: 'The endpoint is a plain `def`, not `async def`. FastAPI runs plain functions in a thread pool, so a slow model call does not block the server from accepting other requests. Start the server and call it from a second terminal:',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `uvicorn app:app --port 8000

# in another terminal
curl http://localhost:8000/health
curl -F "file=@my_cat.jpg" http://localhost:8000/predict`,
            },
            {
              kind: 'p',
              text: 'FastAPI also serves interactive documentation at `http://localhost:8000/docs`, where you can upload an image from the browser, which is handy for showing your work to others.',
            },
            { kind: 'h', text: 'Before you share it' },
            {
              kind: 'table',
              head: ['Concern', 'What to do'],
              rows: [
                [
                  'Reproducibility',
                  'Pin library versions in a requirements file and record which data and code produced the weights.',
                ],
                ['Speed', 'Measure the time per request; batch requests or use a GPU only if you need to.'],
                [
                  'Wrong inputs',
                  'Return clear 4xx errors; consider an "unsure" answer when the top probability is low.',
                ],
                [
                  'Drift',
                  'Log predictions and confidence (never the private images themselves without consent) to notice when real inputs stop looking like training data.',
                ],
                [
                  'Honesty',
                  'Write a short model card: what it was trained on, its validation accuracy, and where it is known to fail.',
                ],
              ],
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Only load checkpoint files you created or trust. PyTorch checkpoints can contain pickled Python objects, and recent PyTorch versions default `torch.load` to a safer weights-only mode for that reason. Keep that default rather than turning it off.',
            },
          ],
          takeaways: [
            'An inference service loads the model once and answers HTTP requests with predictions.',
            'Rebuild the same architecture, load the state_dict, call eval() and disable gradient tracking.',
            'Use the validation preprocessing, never training augmentations, at prediction time.',
            'Validate uploads and return clear error codes.',
            'Document what the model was trained on and where it fails before you share it.',
          ],
          exercise: {
            title: 'Module project: an image classifier you can share',
            steps: [
              'Save your transfer-learning model with its class names, and write `app.py` with `/health` and `/predict` endpoints.',
              'Test it with curl on three images per class plus one non-image file, and confirm the error response.',
              'Add a confidence threshold: if the top probability is below 0.6, return `"label": "unsure"` alongside the predictions.',
              'Write a `requirements.txt` with pinned versions and a README with run instructions, example requests and a short model card.',
              'Ask a friend to run it from your README alone, and fix anything that confused them.',
            ],
          },
          quiz: [
            {
              question: 'Why should the model be loaded at startup rather than inside the /predict function?',
              options: [
                'Loading weights is slow, so doing it on every request would waste time and memory',
                'FastAPI does not allow file access inside endpoints',
                'The model would forget its classes',
              ],
              answer: 0,
              explain:
                'Loading once and reusing the in-memory model keeps each request fast; reloading per request repeats expensive disk and setup work.',
            },
            {
              question: 'Your service gives worse predictions than validation did. Which bug is the most likely cause?',
              options: [
                'The endpoint uses def instead of async def',
                'The service returns the top 3 predictions',
                'The upload limit is 5 MB',
                'The service applies different preprocessing (for example, no normalization) than validation used',
              ],
              answer: 3,
              explain:
                'A mismatch between training-time and serving-time preprocessing silently changes the inputs the model sees, which is a classic cause of worse results in production.',
            },
          ],
        },
      ],
    },
  ],
};

export default content;

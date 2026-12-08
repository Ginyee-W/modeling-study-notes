(() => {
  'use strict';

  const tuningScenarios = [
    ['learning_rate eta', '训练分持续改善，但验证分很快见顶、之后转差时，可试着降低学习率，并增加轮数上限，让早停重新选轮。'],
    ['n_estimators num_iterations num_boost_round', '验证指标到训练上限仍在改善时，可提高轮数上限并保留早停。若验证已走弱，优先复查最佳轮次。随机森林可在换种子后结果波动较大时试着增加树数。'],
    ['max_depth', 'Train AUC 很高、Test 或 OOT 明显落后，且树出现很深的分支时，可试着降低最大深度，观察 OOT 和重点客群是否一起改善。'],
    ['max_leaves num_leaves', '单棵树出现大量细碎叶子、OOT 衰减或风险分箱倒挂时，可试着减少叶子预算，并检查是否误伤有代表性的高风险子群。'],
    ['min_child_weight min_sum_hessian_in_leaf', '分裂集中在 Hessian 支撑很弱的小区域时，可试着提高门槛。类别加权也会改变 Hessian，比较时要核对实际叶子样本量。'],
    ['min_data_in_leaf min_child_samples min_samples_leaf', '叶子只有少量记录，或小客群分数随重训明显波动时，可试着提高叶子样本量门槛，再检查稀有但真实的风险信号。'],
    ['gamma min_split_loss min_gain_to_split min_split_gain', '树上有很多收益很小的分裂，且验证收益有限时，可试着提高最小分裂增益，看泛化是否改善。'],
    ['reg_lambda lambda_l2', '相邻叶子的原始分数差别过大，重训时极端分数不稳，可试着加强 L2，并在同一验证口径下比较区分度和校准。'],
    ['reg_alpha lambda_l1', '许多弱信号产生零碎的叶子修正，验证收益很小，可试着加强 L1，让较弱的修正更容易收缩到零。'],
    ['max_delta_step', '极不平衡的二分类在前几轮出现特别大的叶子修正、验证损失跳动时，可试一个较小的正值来限制单轮叶子输出。'],
    ['scale_pos_weight', '坏样本标为 1、占比少，且固定通过率下坏样本捕获不足时，可从 1 与若干温和权重做对照。同步检查误报、概率校准和已有样本权重。'],
    ['is_unbalance', 'LightGBM 二分类中少数类捕获不足时，可用 True 做自动平衡对照。同次实验选择自动平衡或手动正类权重其中一种。'],
    ['class_weight', '不同类别的漏判成本或频率差异大时，可比较均匀权重与按类别加权。若已有逐行权重，先核对两者叠加后的实际权重。'],
    ['sample_weight', '需要提高近期样本、与目标客群相似的样本或高成本样本对训练的贡献时，传入逐行权重，并比较未加权基线及有效样本量。'],
    ['subsample bagging_fraction', '数据量大、树容易反复拟合同一批训练噪声时，可温和降低行采样比例。LightGBM 普通 bagging 还需要设置正的 bagging_freq。'],
    ['bagging_freq subsample_freq', 'LightGBM 已降低行采样比例，希望真正启用普通 bagging 时，设置正的采样频率。再检查近期与少数类客群的表现。'],
    ['pos_bagging_fraction neg_bagging_fraction', 'LightGBM 二分类负样本很多且训练成本高时，可对照保留正样本、降低负样本采样比例的方案，并确认 bagging_freq 已启用。'],
    ['colsample_bytree feature_fraction', '特征多且高度相关，单棵树总依赖同一批变量时，可温和降低每棵树可见的特征比例，并检查关键变量缺席时的影响。'],
    ['colsample_bylevel colsample_bynode feature_fraction_bynode', '树在多个层次反复依赖同一组特征时，可试更细粒度的列采样。与按树采样叠加前先核对有效比例和训练方法支持。'],
    ['max_features', '随机森林的树之间太相似、换种子后仍受少数强特征主导时，可试着降低每个节点的候选特征数。'],
    ['tree_method', '样本量大、精确搜切点的时间超过预算时，可用 hist 做速度与验证效果对照。'],
    ['grow_policy', '想比较按深度控制复杂度与优先拟合局部高收益区域时，在支持的树方法里对照两种生长策略，同时对齐深度和叶子预算。'],
    ['max_bin', '有用切点可能落在同一箱、调深树仍学不出来时，可试增大箱数。显存或训练时间吃紧时，可以反向试较小值。'],
    ['min_data_in_bin', '直方图中出现许多由极少记录支撑的分箱、切点随窗口波动时，可试着提高每箱最小数据量，检查重要尾部信号是否保留。'],
    ['data_sample_strategy', '样本量很大、普通 bagging 的用时或效果不理想时，可对照 GOSS，观察训练时间、OOT 和少数类捕获。'],
    ['top_rate', '使用 GOSS 后，大梯度样本中的有效信号被丢得太多时，可试着提高保留比例，并一起核对总采样预算。'],
    ['other_rate', '使用 GOSS 后，大量低梯度样本支撑的主客群表现下降时，可试着提高其抽样比例，重新比较速度和效果。'],
    ['enable_bundle', '稀疏特征很多时，可用 EFB 节约训练资源。若在排查近似互斥列的表现差异，可关闭后做单项对照。'],
    ['drop_rate rate_drop', '普通提升模型的训练和验证表现差距较大时，可用小幅丢树做 DART 对照。若两边指标一起走弱，可试较低丢树率。'],
    ['max_drop', 'LightGBM 已有树越来越多，中后段的丢树数量过大、验证曲线波动时，可收紧每轮丢树数量上限。'],
    ['skip_drop', '在有丢树的轮次中导数波动明显时，可提高跳过概率，让更多轮次使用完整旧模型打分。'],
    ['one_drop', 'XGBoost 已启用 DART，但树少、设定的丢树率低，实际经常抽不到树时，可试着让执行 dropout 的轮次至少选中一棵旧树。'],
    ['categorical_feature enable_categorical', '行业、渠道等无自然顺序的编码被误当连续数值时，可按所用库声明原生类别特征，并核对训练和推理的类别口径。'],
    ['max_cat_to_onehot', '分类型列接近独热与类别分组的切换点，且低基数类别需要单独建规则时，可比较不同切换门槛的 OOT 表现。'],
    ['cat_smooth', '渠道或设备类别很多、尾部类别样本少，类别统计随时间波动时，可试加强平滑。'],
    ['cat_l2', '类别分裂反复利用稀少类别、训练收益高而 OOT 不稳时，可试加强类别分裂的 L2 正则。'],
    ['min_data_per_group', '高基数类别的分组受稀少类别驱动时，可试着提高类别分组的数据量约束，再看尾部客群识别。'],
    ['missing', 'XGBoost 遇到业务哨兵值，且该数值在相关列中均表示缺失时，可用同一 missing 设置训练与推理。各列含义不同时先逐列转换。'],
    ['use_missing', 'LightGBM 的数值缺失本身含有业务信息时，可保留原生缺失路径，对照按列填补方案的 OOT 表现。'],
    ['zero_as_missing', '数据字典确认零代表未观测或稀疏占位时，可对照零按缺失处理。若零是有效业务值，核对稀疏输入里零的语义。'],
    ['early_stopping_rounds rounds', '验证指标连续多轮没有改善、树还在累加时，可设置早停等待轮数。验证曲线波动较大时，比较稍长的等待期。'],
    ['min_delta', '早停指标常有微小抖动、本来已平台化却不断刷新时，可试设置最小有效改善量，并匹配指标的量级。'],
    ['save_best', '早停后还要交付裁剪过的模型，且下游按模型中实际树数推理时，可启用保留最佳轮的设置。'],
    ['eval_metric metric_name scoring', '若关心坏样本排序，可比较 AUC 作为选型指标。若分数要作为概率使用，可评估 logloss，并对齐早停与最终评估的指标方向。'],
    ['maximize', '用自定义早停指标、框架无法推断方向时，明确 AUC 类指标越大越好，损失类指标越小越好。'],
    ['data_name eval_set', '提供了多份评估数据、需要确保早停监控开发验证集时，可显式指定数据集，并预留独立 OOT。'],
    ['n_splits cv', '验证折里坏样本过少或分数波动明显时，可调整折数并检查每折标签覆盖。同客或时序场景优先选择合适的划分器。'],
    ['estimators', '如果几个基模型的预测高度相关，可移除贡献重复的模型，或比较在不同客群上有互补表现的基模型组合。'],
    ['final_estimator', '如果二层训练分数高、验证分数却走弱，可用带正则化的逻辑回归对照更复杂的元模型。'],
    ['stack_method', '如果只用类别标签合并模型会丢掉排序信息，且各基模型都能输出概率，可改用 predict_proba 作为二层输入。'],
    ['passthrough', '如果原始特征在基模型分数之外仍提供增量信息，可比较让二层同时接收原始特征，并用独立验证检查收益和过拟合。'],
    ['shuffle', '样本近似独立、原始行按标签或批次排列时，可在随机分折前打乱。时间外验证保留时间顺序。'],
    ['random_state', '需要区分参数变更的效果与抽样波动时，先固定种子，再用多个种子复核稳定性。'],
    ['max_iter', '逻辑回归出现未收敛提示时，先检查特征尺度，再试着提高求解迭代上限。'],
    ['strategy add_indicator', '某些字段的缺失与风险相关时，可比较训练折内的填补策略及缺失指示特征，再检查时间外缺失分布。'],
    ['param_grid', '参数组合成倍增长，或最佳结果总出现在搜索边界时，可缩小候选组合后重新定义有业务意义的搜索范围。'],
    ['refit', '网格搜索选完参数后，需要在开发集重训出待交付的最终模型时，可启用 refit。多指标时选定最终依据。'],
    ['return_train_score', '要判断参数是否只提高训练分、验证却走弱时，可暂时启用训练折评分以诊断过拟合。'],
    ['error_score', '某些搜参组合执行失败，想知道是哪个参数不兼容时，可用 raise 快速暴露原始异常。'],
    ['n_jobs pre_dispatch', '搜参时内存暴涨或任务互相争抢线程，可降低外层并行数或预派发数，并核对树模型内部线程。'],
    ['verbose', '长时间搜参无法判断是否仍在推进时，可提高日志级别观察完成进度。'],
    ['objective', '排序、概率估计或回归误差的业务目标发生变化时，检查训练目标是否匹配标签及输出，联动验证指标。'],
    ['half_life_days', '旧月份的风险规律明显失效、近期标签已成熟时，可用历史滚动回测比较几个半衰期，检查可靠样本是否过度集中。'],
    ['weight_low weight_high', '对抗加权后少量记录主导训练、有效样本量明显下降时，可收紧权重限幅，再比较独立时间窗。'],
    ['importance_type', '需要解释变量经常被用到、还是单次分裂收益较高时，切换重要性口径并并列查看，相关变量还可分组验证。'],
  ];

  const parameterMeanings = [
    ['learning_rate eta', '缩放每轮新树加入模型的分数。值越小，单轮对原始分数的修正越小。'],
    ['n_estimators', '控制集成模型的规模。对梯度提升是提升轮数上限，对随机森林是树的数量。'],
    ['num_iterations num_boost_round', '设置最多执行多少轮提升。配置早停时，训练可能提前结束。'],
    ['max_depth', '限制单棵树从根到叶的最大深度，控制一条路径最多能连续分裂多少层。'],
    ['max_leaves num_leaves', '限制单棵树的最大叶子数，控制一棵树最多能把样本划分成多少个终端区域。'],
    ['min_child_weight', 'XGBoost 分裂后每个子节点所需的最低 Hessian 和。提高门槛会排除曲率支撑较弱的分裂。'],
    ['min_sum_hessian_in_leaf', 'LightGBM 要求每个叶子的 Hessian 和达到这个下限。阈值作用于二阶导数之和。'],
    ['min_data_in_leaf min_child_samples', 'LightGBM 的叶子样本量下限。实现中用 Hessian 近似，个别叶子的实际样本数可能低于设定值。'],
    ['min_samples_leaf', '限定分裂后每个叶子至少包含多少训练样本。小数设置按训练样本比例换算。'],
    ['min_samples_split', '限定父节点至少有多少训练样本才能尝试分裂。小数设置按训练样本比例换算。'],
    ['min_impurity_decrease', '设置接受切分所需的最小加权不纯度下降，提高它会阻止收益较小的切分。'],
    ['ccp_alpha', '设置代价复杂度剪枝中每个叶子的惩罚。值越大，通常得到的子树越小。'],
    ['gamma min_split_loss', 'XGBoost 对新增叶子的惩罚，也是分裂所需的最小损失下降门槛。值越大，分裂越保守。'],
    ['min_gain_to_split min_split_gain', 'LightGBM 接受分裂所需的最小增益。低于门槛的候选切分会被排除。'],
    ['reg_lambda lambda_l2', '设置叶子分数的 L2 正则强度。提高它会压低叶子输出的绝对值。'],
    ['reg_alpha lambda_l1', '设置叶子分数的 L1 正则强度。提高它会收缩叶子输出，较小的修正可能直接变成零。'],
    ['max_delta_step', '为正值时，限制每个叶子在乘学习率前的输出绝对值。设为 0 时取消这项限制。'],
    ['scale_pos_weight', '把标签为 1 的样本训练权重乘以该系数，同时缩放这些样本的梯度和 Hessian。'],
    ['is_unbalance', '开启 LightGBM 的自动类别平衡。以二分类为例，它根据训练标签计数提高较少类别的相对权重。'],
    ['class_weight', '按标签类别分配训练权重。同类样本共用一个类别系数，传入的逐行权重还会与它相乘。'],
    ['sample_weight', '给每条训练记录指定权重，改变它在拟合损失或统计量中的贡献。'],
    ['sampling_strategy', '控制要重采样的类别和目标样本量。二分类中使用浮点数时，表示重采样后少数类与多数类的样本数之比。'],
    ['k_neighbors', '控制 SMOTE 为每个待插值样本搜索的同类近邻数量。每次从这些近邻里挑一个做插值。'],
    ['subsample', '控制建树时抽取的样本行比例。XGBoost 每轮采样，LightGBM 普通 bagging 按 bagging_freq 刷新样本。'],
    ['bagging_fraction', '设置 LightGBM 普通 bagging 每次抽取的样本比例。需要配合正的 bagging_freq。'],
    ['bagging_freq subsample_freq', '控制 LightGBM 普通 bagging 的抽样频率。设为 k 时，每 k 轮重新抽样，期间复用该批样本。0 表示关闭。'],
    ['pos_bagging_fraction', 'LightGBM 二分类分层 bagging 中，控制每次保留的正类样本比例。'],
    ['neg_bagging_fraction', 'LightGBM 二分类分层 bagging 中，控制每次保留的负类样本比例。'],
    ['colsample_bytree feature_fraction', '控制每棵树可用于分裂搜索的特征比例。每棵树分别抽取候选特征。'],
    ['colsample_bylevel', 'XGBoost 在树的每个深度层重新抽取候选特征的比例。'],
    ['colsample_bynode feature_fraction_bynode', '控制每个节点做分裂搜索时可用的特征比例。若同时用按树采样，会在已抽中的特征内继续选择。'],
    ['max_features', '控制随机森林在单个节点搜索分裂时考虑的候选特征数，也可用比例等形式指定。'],
    ['tree_method', '选择 XGBoost 建树时的分裂搜索方法。例如 hist 使用分箱后的直方图来比较候选切点。'],
    ['grow_policy', '决定 XGBoost 下一个优先分裂的节点。depthwise 优先浅层，lossguide 优先分裂增益较高的候选。'],
    ['max_bin', '控制每个特征离散成直方图时的最大箱数。箱数上限会影响候选切点的粒度。'],
    ['min_data_in_bin', '约束 LightGBM 构造分箱边界时每个箱的数据支撑。值越大，分箱通常越粗。'],
    ['data_sample_strategy', '选择 LightGBM 训练时的样本选取策略，例如普通 bagging 或按梯度筛选的 GOSS。'],
    ['top_rate', 'GOSS 保留大绝对梯度样本的比例，以进入采样的全体样本为分母。'],
    ['other_rate', 'GOSS 从剩下的小梯度样本中随机抽取的数量占全体样本的比例。'],
    ['enable_bundle', '控制是否启用 EFB，把很少同时非零的稀疏特征合并到同一内部特征束。'],
    ['boosting_type', '选择 LightGBM 的提升模式。dart 启用训练轮次中的树 dropout 和权重缩放。'],
    ['booster', '选择 XGBoost 的提升器类型。dart 启用带 dropout 的树提升。'],
    ['drop_rate rate_drop', '控制执行 DART dropout 时的丢树比例。实际丢树数由抽样及对应实现的限制决定。'],
    ['max_drop', '限制 LightGBM DART 一轮最多移出多少棵旧树。'],
    ['skip_drop', '选择整轮跳过 dropout 的概率。跳过时用所有已有树计算本轮训练分数。'],
    ['one_drop', 'XGBoost 执行 dropout 时若没有抽中旧树，则补抽一棵。跳过整轮 dropout 时此设置无效。'],
    ['normalize_type', '选择 XGBoost DART 的缩放方式，决定新树和被移出旧树的权重如何更新。'],
    ['xgboost_dart_mode', '控制 LightGBM 是否采用 XGBoost 按树模式的 DART 缩放规则。'],
    ['categorical_feature', '指定 LightGBM 哪些列按类别特征处理，以类别或类别集合参与分裂。'],
    ['enable_categorical', '开启 XGBoost 对类别类型输入的原生支持，使相应列可以采用类别分裂。'],
    ['max_cat_to_onehot', '设置按类别数选择分裂方式的门槛。类别数较少时可用单类别对其余类别的切分。'],
    ['cat_smooth', '控制 LightGBM 类别分裂的平滑强度，减弱稀有类别统计量的波动。'],
    ['cat_l2', '设置 LightGBM 类别分裂评分中的 L2 正则强度。'],
    ['min_data_per_group', '控制 LightGBM 进行类别分组时的最小数据量要求。'],
    ['missing', '指定 XGBoost 在输入中视为缺失的数值，例如 NaN 或统一的哨兵值。'],
    ['use_missing', '控制 LightGBM 是否启用原生缺失值处理。'],
    ['zero_as_missing', '控制 LightGBM 是否把零也按缺失处理，包括稀疏矩阵中未存储的零。'],
    ['early_stopping_rounds rounds', '设定早停等待轮数。指定的指标连续这么多轮没有达到改善条件时，训练停止。'],
    ['min_delta', '监控指标至少变化这么多，才计为一次有效改善并重置早停等待。'],
    ['save_best', '控制 XGBoost 的早停回调是否在训练结束后将树模型裁剪到最佳轮。'],
    ['eval_metric', '指定每轮在评估数据上计算的指标，例如 logloss 或 AUC；早停可监控指定的指标。'],
    ['metric_name', '告诉早停回调监控已计算的哪一项指标。'],
    ['scoring', '指定交叉验证或搜索过程中给每个候选模型打分的规则。'],
    ['maximize', '设置早停比较方向。True 代表指标越大越好，False 代表越小越好。'],
    ['data_name', '在已提供的评估数据中，按名称指定早停回调监控哪一份。'],
    ['eval_set evals', '提供训练过程中用于计算评估指标的数据集。若配置早停，会在指定的评估集上监控表现。'],
    ['n_splits', '设置交叉验证器生成的折数。'],
    ['cv', '指定交叉验证如何划分样本，可传折数或划分器。Stacking 用它生成折外预测，网格搜索用它给候选配置评分。'],
    ['estimators', '指定 Stacking 第一层使用哪些带名称的基模型。'],
    ['final_estimator', '指定 Stacking 的第二层模型，用来组合各基模型的预测。'],
    ['stack_method', '指定 Stacking 从基模型取哪类结果给第二层，例如概率、决策分数或预测类别。'],
    ['passthrough', '控制 Stacking 第二层是否在基模型预测之外也接收原始特征。'],
    ['shuffle', '控制随机分折前是否先打乱样本行。'],
    ['random_state seed', '设置随机过程的种子，影响抽样、打乱或模型内部的随机选择。'],
    ['max_iter', '设置求解器最多运行多少次迭代。'],
    ['strategy', '指定 SimpleImputer 如何计算缺失填充值，例如中位数、均值、众数或常量。'],
    ['add_indicator', '控制 SimpleImputer 是否增加缺失标记列，记录哪些原始值缺失。'],
    ['param_grid', '列出网格搜索要枚举的每个超参数及其候选值。'],
    ['refit', '控制搜索结束后是否在完整开发数据上重训选中的配置。多指标时也可指定按哪项指标选型。'],
    ['return_train_score', '控制搜索结果是否额外保留各候选配置在训练折上的评分。'],
    ['error_score', '指定候选拟合失败时记录的分数，或用 raise 让训练直接抛出异常。'],
    ['n_jobs', '控制并行度。网格搜索中是同时处理的任务数，在树模型中控制模型内部使用的线程或并行任务。'],
    ['pre_dispatch', '控制网格搜索提前派发的任务数，影响等待执行的任务量和内存用量。'],
    ['verbose', '控制运行时输出日志的详细程度。'],
    ['objective', '指定模型拟合时最小化的损失或优化目标，例如二分类对数损失。'],
    ['half_life_days', '设置时间衰减的半衰期（天）。样本距基准日每多一个半衰期，原始权重减半。'],
    ['reference_time', '指定计算样本年龄的基准时点。时间衰减根据样本距这个时点的天数计算。'],
    ['weight_low', '设置对抗加权时原始密度比权重的截断下限。'],
    ['weight_high', '设置对抗加权时原始密度比权重的截断上限。'],
    ['importance_type', '选择树模型的特征重要性统计口径，例如分裂次数、平均增益或总增益。'],
    ['callbacks', '指定训练过程调用的回调，例如监控指标、早停或记录训练历史。'],
    ['iteration_range', '指定 XGBoost 预测时使用的提升轮次范围。下标从 0 开始，包含左端且排除右端。'],
    ['estimator', '指定当前工具需要训练或包装的底层模型，例如网格搜索要评估的 Pipeline。'],
    ['ddof', '控制计算方差或标准差时的分母修正，用样本数减去 ddof 作分母。'],
  ];
  const expandAliases = entries => new Map(entries.flatMap(([names, text]) =>
    names.split(' ').map(name => [name, text])
  ));
  const scenarios = expandAliases(tuningScenarios);
  const meanings = expandAliases(parameterMeanings);
  const codeOnly = new Set(['missing', 'rounds', 'cv', 'scoring', 'refit',
    'verbose', 'strategy', 'maximize', 'objective', 'seed', 'callbacks', 'estimator', 'evals']);
  const main = document.querySelector('main');
  if (!main) return;

  const tooltip = document.createElement('div');
  tooltip.id = 'parameter-tooltip';
  tooltip.className = 'parameter-tooltip';
  tooltip.setAttribute('role', 'tooltip');
  tooltip.hidden = true;
  const name = document.createElement('strong');
  const guidance = document.createElement('p');
  tooltip.append(name, guidance);

  const svgNamespace = 'http://www.w3.org/2000/svg';
  const connector = document.createElementNS(svgNamespace, 'svg');
  connector.classList.add('parameter-curve');
  connector.setAttribute('aria-hidden', 'true');
  connector.setAttribute('hidden', '');
  connector.innerHTML = `
    <defs>
      <marker id="parameter-curve-tip" viewBox="0 0 8 8" refX="7" refY="4"
        markerWidth="7" markerHeight="7" orient="auto">
        <path d="M1 1 L7 4 L1 7" fill="none" stroke="#6474ee" stroke-linecap="round"/>
      </marker>
    </defs>
    <path fill="none" stroke="#6474ee" stroke-width="1.3" stroke-dasharray="4 4"
      stroke-linecap="round" marker-end="url(#parameter-curve-tip)"/>
  `;
  const curve = connector.lastElementChild;
  document.body.append(connector, tooltip);

  let active = null;
  let pinned = false;
  let closeTimer = 0;
  let positionFrame = 0;

  function closeTooltip() {
    window.clearTimeout(closeTimer);
    active?.setAttribute('aria-expanded', 'false');
    active?.removeAttribute('aria-describedby');
    active = null;
    pinned = false;
    tooltip.hidden = true;
    connector.setAttribute('hidden', '');
  }

  function positionTooltip() {
    positionFrame = 0;
    if (!active) return;
    const anchor = active.getBoundingClientRect();
    const scrollBox = active.closest('.table-wrap, pre');
    const clip = scrollBox?.getBoundingClientRect();
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = document.documentElement.clientHeight;
    if (anchor.bottom <= 0 || anchor.top >= viewportHeight ||
        anchor.right <= 0 || anchor.left >= viewportWidth ||
        (clip && (anchor.left >= clip.right || anchor.right <= clip.left ||
                  anchor.top >= clip.bottom || anchor.bottom <= clip.top))) {
      closeTooltip();
      return;
    }

    const margin = 12;
    const gap = 50;
    const width = tooltip.offsetWidth;
    const height = tooltip.offsetHeight;
    const centerX = (anchor.left + anchor.right) / 2;
    const above = anchor.top >= height + gap + margin ||
      anchor.top > viewportHeight - anchor.bottom;
    const side = anchor.right + gap + width <= viewportWidth - margin ? 1 :
      (anchor.left - gap - width >= margin ? -1 : 0);
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
    const left = clamp(side === 1 ? anchor.right + gap :
      side === -1 ? anchor.left - gap - width : centerX - width / 2,
      margin, viewportWidth - width - margin);
    const top = clamp(above ? anchor.top - height - gap : anchor.bottom + gap,
      margin, viewportHeight - height - margin);
    tooltip.style.left = left + 'px';
    tooltip.style.top = top + 'px';

    const startX = clamp(centerX, margin, viewportWidth - margin);
    const startY = above ? anchor.top - 5 : anchor.bottom + 6;
    const endX = side === 1 ? left - 3 : side === -1 ? left + width + 3 :
      clamp(startX + 28, left + 18, left + width - 18);
    const endY = side ? top + (above ? height * 0.57 : height * 0.43) :
      (above ? top + height + 3 : top - 3);
    const bendY = startY + (endY - startY) * 0.77;
    const controls = side ? `${startX} ${bendY}, ${endX - side * 26} ${endY}` :
      `${startX} ${bendY}, ${endX} ${startY + (endY - startY) * 0.55}`;
    curve.setAttribute('d', `M ${startX} ${startY} C ${controls}, ${endX} ${endY}`);
    connector.removeAttribute('hidden');
  }

  function showTooltip(button, description) {
    window.clearTimeout(closeTimer);
    if (active !== button) {
      closeTooltip();
      active = button;
      name.textContent = button.textContent;
      guidance.textContent = description;
      button.setAttribute('aria-expanded', 'true');
      button.setAttribute('aria-describedby', tooltip.id);
      tooltip.hidden = false;
    }
    positionTooltip();
  }

  function scheduleClose() {
    window.clearTimeout(closeTimer);
    if (!pinned) closeTimer = window.setTimeout(closeTooltip, 260);
  }

  function schedulePosition() {
    if (active && !positionFrame) positionFrame = window.requestAnimationFrame(positionTooltip);
  }

  function createTrigger(label, description) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'parameter-token';
    button.textContent = label;
    button.setAttribute('aria-controls', tooltip.id);
    button.setAttribute('aria-expanded', 'false');
    button.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'touch' && !pinned) showTooltip(button, description);
    });
    button.addEventListener('pointerleave', scheduleClose);
    button.addEventListener('focus', () => showTooltip(button, description));
    button.addEventListener('blur', () => {
      if (active === button) closeTooltip();
    });
    button.addEventListener('click', () => {
      if (active === button && pinned) closeTooltip();
      else {
        showTooltip(button, description);
        pinned = active === button;
      }
    });
    return button;
  }

  const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
  const sources = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.parentElement.closest('a, button, script, style, svg, .equation, .sources')) continue;
    if (/[a-z]/i.test(node.data)) sources.push(node);
  }
  // Keep MathJax fragments and example code text intact when adding triggers.
  const tokens = /\\\([^]*?\\\)|[A-Za-z_]\w*/g;
  for (const node of sources) {
    const inlineCode = node.parentElement.closest('code');
    const example = node.parentElement.closest('pre');
    const tuningContext = !example && node.parentElement.closest('[data-parameter-tooltips="tuning"]');
    const fragment = document.createDocumentFragment();
    let end = 0;
    for (const match of node.data.matchAll(tokens)) {
      const label = match[0];
      const parameter = label.replace(/^model__/, '');
      if (!meanings.has(parameter)) continue;
      if (codeOnly.has(parameter) && !inlineCode) continue;
      if (example) {
        const after = node.data.slice(match.index + label.length);
        const before = node.data.slice(0, match.index);
        const asKeyword = /^\s*=(?!=)/.test(after);
        const beforeOnLine = before.slice(before.lastIndexOf('\n') + 1);
        const asMappingKey = /^\s*["']$/.test(beforeOnLine) && /^["']\s*:/.test(after);
        if (!asKeyword && !asMappingKey && !['weight_low', 'weight_high'].includes(parameter)) continue;
      }
      const description = (tuningContext && scenarios.get(parameter)) || meanings.get(parameter);
      fragment.append(node.data.slice(end, match.index), createTrigger(label, description));
      end = match.index + label.length;
    }
    if (end) {
      fragment.append(node.data.slice(end));
      node.replaceWith(fragment);
    }
  }

  tooltip.addEventListener('pointerenter', () => window.clearTimeout(closeTimer));
  tooltip.addEventListener('pointerleave', scheduleClose);
  document.addEventListener('pointerdown', event => {
    if (active && !event.target.closest('.parameter-token, .parameter-tooltip')) closeTooltip();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeTooltip();
  });
  window.addEventListener('resize', schedulePosition);
  window.addEventListener('scroll', schedulePosition, { capture: true, passive: true });
})();
